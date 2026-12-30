/**
 * USP 2 — Issue-liveness scoring, applied to report triage instead of upstream
 * GitHub issues. Same idea we used by hand earlier in this project (days since
 * last activity, whether a maintainer/company actually engaged) turned into a
 * reusable scoring function over our own reports.
 */

export type EngagementStatus =
  | "AWAITING_FIRST_RESPONSE"
  | "ALIVE"
  | "STALE"
  | "ABANDONED"
  | "CLOSED";

export interface EngagementInfo {
  status: EngagementStatus;
  daysSinceCreated: number;
  daysSinceLastResponse: number | null;
}

const TERMINAL_STATUSES = new Set([
  "ACCEPTED",
  "DUPLICATE",
  "INFORMATIVE",
  "NOT_APPLICABLE",
  "RESOLVED",
  "REJECTED",
]);

const daysBetween = (from: string, to: Date = new Date()): number =>
  Math.floor((to.getTime() - new Date(from).getTime()) / (1000 * 60 * 60 * 24));

export function computeEngagement(report: {
  status: string;
  createdAt: string;
  lastCompanyResponseAt: string | null;
}): EngagementInfo {
  const daysSinceCreated = daysBetween(report.createdAt);

  if (TERMINAL_STATUSES.has(report.status)) {
    return {
      status: "CLOSED",
      daysSinceCreated,
      daysSinceLastResponse: report.lastCompanyResponseAt ? daysBetween(report.lastCompanyResponseAt) : null,
    };
  }

  if (!report.lastCompanyResponseAt) {
    return {
      status: daysSinceCreated > 3 ? "ABANDONED" : "AWAITING_FIRST_RESPONSE",
      daysSinceCreated,
      daysSinceLastResponse: null,
    };
  }

  const daysSinceLastResponse = daysBetween(report.lastCompanyResponseAt);
  let status: EngagementStatus = "ALIVE";
  if (daysSinceLastResponse > 14) status = "ABANDONED";
  else if (daysSinceLastResponse > 3) status = "STALE";

  return { status, daysSinceCreated, daysSinceLastResponse };
}

export interface ResponsivenessSummary {
  score: number; // 0-100
  totalReports: number;
  respondedReports: number;
  avgFirstResponseHours: number | null;
}

/**
 * Aggregates per-program responsiveness into a single public trust score,
 * the way we scored "is this upstream issue alive" but as a forward-looking
 * signal hackers can use to pick which programs are worth their time.
 */
export function computeResponsiveness(
  reports: { createdAt: string; lastCompanyResponseAt: string | null; status: string }[]
): ResponsivenessSummary {
  const totalReports = reports.length;
  if (totalReports === 0) {
    return { score: 100, totalReports: 0, respondedReports: 0, avgFirstResponseHours: null };
  }

  const responded = reports.filter((r) => r.lastCompanyResponseAt || TERMINAL_STATUSES.has(r.status));
  const responseHours: number[] = [];
  for (const r of reports) {
    if (!r.lastCompanyResponseAt) continue;
    const hours =
      (new Date(r.lastCompanyResponseAt).getTime() - new Date(r.createdAt).getTime()) / (1000 * 60 * 60);
    if (hours >= 0) responseHours.push(hours);
  }
  const avgFirstResponseHours = responseHours.length
    ? Math.round(responseHours.reduce((a, b) => a + b, 0) / responseHours.length)
    : null;

  const respondedRatio = responded.length / totalReports;
  // Score blends response coverage with speed: fast + high-coverage -> near 100,
  // slow or mostly-ignored -> drops sharply.
  let speedFactor = 1;
  if (avgFirstResponseHours !== null) {
    if (avgFirstResponseHours > 24 * 14) speedFactor = 0.3;
    else if (avgFirstResponseHours > 24 * 3) speedFactor = 0.6;
    else if (avgFirstResponseHours > 24) speedFactor = 0.85;
  }
  const score = Math.round(respondedRatio * speedFactor * 100);

  return {
    score,
    totalReports,
    respondedReports: responded.length,
    avgFirstResponseHours,
  };
}
