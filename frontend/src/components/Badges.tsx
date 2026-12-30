import { ReportStatus, Severity, ProgramStatus, ScopeVerdict, EngagementStatus } from "../types";

const severityColors: Record<Severity, string> = {
  NONE: "bg-slate-700 text-slate-200",
  LOW: "bg-sky-900 text-sky-300",
  MEDIUM: "bg-amber-900 text-amber-300",
  HIGH: "bg-orange-900 text-orange-300",
  CRITICAL: "bg-red-900 text-red-300",
};

const statusColors: Record<ReportStatus, string> = {
  SUBMITTED: "bg-slate-700 text-slate-200",
  TRIAGING: "bg-indigo-900 text-indigo-300",
  ACCEPTED: "bg-red-900 text-red-300",
  DUPLICATE: "bg-slate-700 text-slate-300",
  INFORMATIVE: "bg-slate-700 text-slate-300",
  NOT_APPLICABLE: "bg-slate-700 text-slate-300",
  RESOLVED: "bg-red-800 text-red-200",
  REJECTED: "bg-red-950 text-red-300",
};

const programStatusColors: Record<ProgramStatus, string> = {
  DRAFT: "bg-slate-700 text-slate-200",
  ACTIVE: "bg-red-900 text-red-300",
  PAUSED: "bg-amber-900 text-amber-300",
  CLOSED: "bg-red-950 text-red-300",
};

export function SeverityBadge({ value }: { value: Severity }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${severityColors[value]}`}>
      {value}
    </span>
  );
}

export function StatusBadge({ value }: { value: ReportStatus }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[value]}`}>
      {value.replace("_", " ")}
    </span>
  );
}

export function ProgramStatusBadge({ value }: { value: ProgramStatus }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${programStatusColors[value]}`}>
      {value}
    </span>
  );
}

const scopeColors: Record<ScopeVerdict, string> = {
  IN_SCOPE: "bg-red-900 text-red-300",
  OUT_OF_SCOPE: "bg-red-950 text-red-300",
  UNCLEAR: "bg-slate-700 text-slate-300",
};

const scopeLabels: Record<ScopeVerdict, string> = {
  IN_SCOPE: "In scope",
  OUT_OF_SCOPE: "Out of scope",
  UNCLEAR: "Scope unclear",
};

export function ScopeBadge({ value }: { value: ScopeVerdict }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${scopeColors[value]}`}>
      {scopeLabels[value]}
    </span>
  );
}

export function QualityBadge({ score }: { score: number }) {
  const color =
    score >= 70 ? "bg-red-900 text-red-300" : score >= 40 ? "bg-amber-900 text-amber-300" : "bg-red-950 text-red-300";
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${color}`}>Quality: {score}/100</span>;
}

// USP 2 — per-report engagement/liveness badge, mirrors the "is this issue
// alive" heuristic we used on upstream GitHub issues, applied to our own reports.
const engagementColors: Record<EngagementStatus, string> = {
  AWAITING_FIRST_RESPONSE: "bg-slate-700 text-slate-200",
  ALIVE: "bg-red-900 text-red-300",
  STALE: "bg-amber-900 text-amber-300",
  ABANDONED: "bg-red-950 text-red-300",
  CLOSED: "bg-indigo-900 text-indigo-300",
};
const engagementLabels: Record<EngagementStatus, string> = {
  AWAITING_FIRST_RESPONSE: "Awaiting first response",
  ALIVE: "Actively engaged",
  STALE: "Going stale",
  ABANDONED: "Abandoned",
  CLOSED: "Closed",
};

export function EngagementBadge({ value }: { value: EngagementStatus }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${engagementColors[value]}`}>
      {engagementLabels[value]}
    </span>
  );
}

// USP 1 — known-vulnerability cross-reference flag.
export function AdvisoryBadge({ cveId, severity }: { cveId: string | null; severity: Severity }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${severityColors[severity]}`}>
      Known advisory{cveId ? `: ${cveId}` : ""}
    </span>
  );
}

// USP 2 (aggregated) — public program responsiveness/trust score.
export function ResponsivenessBadge({ score }: { score: number }) {
  const color =
    score >= 70 ? "bg-red-900 text-red-300" : score >= 40 ? "bg-amber-900 text-amber-300" : "bg-red-950 text-red-300";
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${color}`}>Responsiveness: {score}/100</span>;
}
