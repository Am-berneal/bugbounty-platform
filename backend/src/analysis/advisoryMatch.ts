import { db } from "../db";

export interface ManifestEntry {
  name: string;
  version: string;
}

export interface AdvisoryRow {
  id: string;
  packageName: string;
  affectedBelow: string | null;
  cveId: string | null;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  title: string;
  description: string | null;
  patchedVersion: string | null;
  sourceUrl: string | null;
}

/**
 * Parses a company's dependency manifest. Accepts either:
 *  - a package.json-shaped object/string: { "dependencies": { "multer": "^2.0.0" }, "devDependencies": {...} }
 *  - a flat object/string: { "multer": "2.0.0" }
 *  - newline-separated "name@version" / "name version" lines
 * Always best-effort; never throws on malformed input.
 */
export function parseManifest(raw: string | null | undefined): ManifestEntry[] {
  if (!raw || !raw.trim()) return [];
  const entries: ManifestEntry[] = [];

  try {
    const json = JSON.parse(raw);
    const buckets = [json.dependencies, json.devDependencies, json].filter(
      (b) => b && typeof b === "object" && !Array.isArray(b)
    );
    for (const bucket of buckets) {
      for (const [name, versionRaw] of Object.entries(bucket)) {
        if (typeof versionRaw !== "string") continue;
        if (name === "dependencies" || name === "devDependencies") continue;
        entries.push({ name: name.toLowerCase(), version: cleanVersion(versionRaw) });
      }
    }
    if (entries.length) return dedupe(entries);
  } catch {
    // not JSON — fall through to line-based parsing
  }

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const m = trimmed.match(/^([a-zA-Z0-9._\-\/@]+?)[\s@]+v?([0-9]+(?:\.[0-9]+){0,2}[a-zA-Z0-9.\-]*)$/);
    if (m) entries.push({ name: m[1].toLowerCase(), version: cleanVersion(m[2]) });
  }
  return dedupe(entries);
}

function dedupe(entries: ManifestEntry[]): ManifestEntry[] {
  const seen = new Map<string, ManifestEntry>();
  for (const e of entries) seen.set(e.name, e);
  return [...seen.values()];
}

function cleanVersion(v: string): string {
  return v.replace(/^[\^~>=<\s]+/, "").trim();
}

/** Best-effort numeric version comparison; good enough for our seed data's simple ranges. */
function versionLessThan(a: string, b: string): boolean {
  const pa = a.split(/[.\-+]/).map((x) => parseInt(x, 10) || 0);
  const pb = b.split(/[.\-+]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const na = pa[i] ?? 0;
    const nb = pb[i] ?? 0;
    if (na !== nb) return na < nb;
  }
  return false;
}

export interface AdvisoryMatch {
  advisory: AdvisoryRow;
  matchedPackage: string;
  matchedVersion: string | null;
  confidence: "manifest" | "text-mention";
}

/**
 * USP 1 — Known-Vulnerability Cross-Reference Engine.
 * Matches a program's declared dependency manifest (and, as a fallback, bare
 * package-name mentions in the report text) against the seeded advisory feed.
 * Returns the single best (most severe) match, if any.
 */
export function matchAdvisories(manifest: ManifestEntry[], reportText: string): AdvisoryMatch | null {
  const allAdvisories = db.prepare("SELECT * FROM advisories").all() as unknown as AdvisoryRow[];
  if (!allAdvisories.length) return null;

  const severityRank: Record<string, number> = { LOW: 1, MEDIUM: 2, HIGH: 3, CRITICAL: 4 };
  let best: AdvisoryMatch | null = null;

  const consider = (match: AdvisoryMatch) => {
    if (!best || severityRank[match.advisory.severity] > severityRank[best.advisory.severity]) {
      best = match;
    }
  };

  const lowerText = reportText.toLowerCase();
  const mentionsPackage = (packageName: string) =>
    new RegExp(`\\b${packageName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(lowerText);

  // A manifest entry alone isn't enough to flag a specific report — a company
  // having an old dependency somewhere doesn't mean THIS report is about it.
  // Require the report text to actually reference the package before we
  // auto-flag it; the manifest just confirms the version is really affected.
  for (const entry of manifest) {
    if (!mentionsPackage(entry.name)) continue;
    for (const adv of allAdvisories) {
      if (adv.packageName.toLowerCase() !== entry.name) continue;
      if (adv.affectedBelow && !versionLessThan(entry.version, adv.affectedBelow)) continue;
      consider({ advisory: adv, matchedPackage: entry.name, matchedVersion: entry.version, confidence: "manifest" });
    }
  }

  // Fallback: if nothing matched via the manifest (e.g. the package isn't even
  // declared), see if the report text itself names a package with a known
  // advisory anyway — lower-confidence signal, no version confirmation.
  if (!best) {
    for (const adv of allAdvisories) {
      if (mentionsPackage(adv.packageName)) {
        consider({ advisory: adv, matchedPackage: adv.packageName, matchedVersion: null, confidence: "text-mention" });
      }
    }
  }

  return best;
}

/**
 * USP 4 — Roadmap-aware context. Looks up any seeded upstream roadmap/maintainer-
 * posture notes for packages present in the manifest or named in the report text,
 * and joins them into a short combined note for display alongside the report.
 */
export function getRoadmapNote(manifest: ManifestEntry[], reportText: string): string | null {
  const rows = db.prepare("SELECT packageName, note FROM roadmap_signals").all() as {
    packageName: string;
    note: string;
  }[];
  if (!rows.length) return null;

  const names = new Set(manifest.map((m) => m.name));
  const lowerText = reportText.toLowerCase();
  const notes: string[] = [];
  for (const row of rows) {
    const pkg = row.packageName.toLowerCase();
    const re = new RegExp(`\\b${pkg.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (names.has(pkg) || re.test(lowerText)) {
      notes.push(`${row.packageName}: ${row.note}`);
    }
  }
  return notes.length ? notes.join("\n") : null;
}

/**
 * USP 3 — Dependency-wide blast-radius fan-out. Given the package+version an
 * advisory match was found for, finds every OTHER program on the platform whose
 * own declared manifest also depends on that package in an affected range.
 */
export function findAffectedPrograms(
  packageName: string,
  affectedBelow: string | null,
  excludeProgramId: string
): { id: string; title: string; companyUserId: string }[] {
  const programs = db
    .prepare("SELECT id, title, companyUserId, dependencyManifest FROM programs WHERE id != ?")
    .all(excludeProgramId) as any[];

  const affected: { id: string; title: string; companyUserId: string }[] = [];
  for (const p of programs) {
    const manifest = parseManifest(p.dependencyManifest);
    const entry = manifest.find((m) => m.name === packageName.toLowerCase());
    if (!entry) continue;
    if (affectedBelow && !versionLessThan(entry.version, affectedBelow)) continue;
    affected.push({ id: p.id, title: p.title, companyUserId: p.companyUserId });
  }
  return affected;
}

function versionLessThanExported(a: string, b: string) {
  return versionLessThan(a, b);
}
export { versionLessThanExported as versionLessThan };
