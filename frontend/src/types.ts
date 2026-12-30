export type Role = "COMPANY" | "HACKER" | "ADMIN";
export type ProgramStatus = "DRAFT" | "ACTIVE" | "PAUSED" | "CLOSED";
export type Severity = "NONE" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type ReportStatus =
  | "SUBMITTED"
  | "TRIAGING"
  | "ACCEPTED"
  | "DUPLICATE"
  | "INFORMATIVE"
  | "NOT_APPLICABLE"
  | "RESOLVED"
  | "REJECTED";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface Program {
  id: string;
  companyUserId: string;
  title: string;
  description: string;
  scope: string;
  outOfScope: string | null;
  minReward: number;
  maxReward: number;
  status: ProgramStatus;
  createdAt: string;
  companyName?: string;
  companyContactName?: string;
  reportCount?: number;
  dependencyManifest?: string | null;
  openTriageMode?: boolean;
}

export type EngagementStatus = "AWAITING_FIRST_RESPONSE" | "ALIVE" | "STALE" | "ABANDONED" | "CLOSED";

export interface Engagement {
  status: EngagementStatus;
  daysSinceCreated: number;
  daysSinceLastResponse: number | null;
}

export interface Responsiveness {
  score: number;
  totalReports: number;
  respondedReports: number;
  avgFirstResponseHours: number | null;
}

export interface Advisory {
  id: string;
  packageName: string;
  affectedBelow: string | null;
  cveId: string | null;
  severity: Severity;
  title: string;
  description: string | null;
  patchedVersion: string | null;
  sourceUrl: string | null;
}

export interface TriageLogEntry {
  id: string;
  reportId: string;
  actorId: string | null;
  actorRole: Role | null;
  actorName?: string | null;
  action: string;
  note: string | null;
  visibility: "public" | "internal";
  createdAt: string;
}

export interface FanoutAlert {
  id: string;
  programId: string;
  programTitle?: string;
  sourceReportId: string;
  packageName: string;
  affectedVersion: string | null;
  message: string;
  createdAt: string;
  readAt: string | null;
}

export type ScopeVerdict = "IN_SCOPE" | "OUT_OF_SCOPE" | "UNCLEAR";

export interface Report {
  id: string;
  programId: string;
  hackerId: string;
  title: string;
  description: string;
  stepsToReproduce: string;
  severity: Severity;
  status: ReportStatus;
  rewardAmount: number | null;
  paidAt: string | null;
  suggestedSeverity?: Severity | null;
  qualityScore?: number | null;
  qualityFlags?: string[] | null;
  scopeVerdict?: ScopeVerdict | null;
  scopeReason?: string | null;
  duplicateOfId?: string | null;
  duplicateScore?: number | null;
  duplicateOf?: { id: string; title: string; status: ReportStatus } | null;
  createdAt: string;
  updatedAt: string;
  programTitle?: string;
  hackerName?: string;
  companyUserId?: string;
  comments?: Comment[];
  attachments?: Attachment[];
  knownAdvisoryId?: string | null;
  knownAdvisoryNote?: string | null;
  knownAdvisory?: Advisory | null;
  roadmapNote?: string | null;
  lastCompanyResponseAt?: string | null;
  engagement?: Engagement;
  openTriageMode?: boolean;
  triageLog?: TriageLogEntry[];
}

export interface Attachment {
  id: string;
  reportId: string;
  filename: string;
  mimetype: string;
  sizeBytes: number;
  extractedText: string | null;
  createdAt: string;
}

export interface AnalysisPreview {
  duplicate: { id: string; title: string; status: ReportStatus; score: number } | null;
  suggestedSeverity: Severity;
  matchedSeverityKeywords: string[];
  scope: { verdict: ScopeVerdict; mentionedDomains: string[]; reason: string };
  quality: { score: number; flags: string[] } | null;
  summary: string | null;
  knownAdvisory?: {
    cveId: string | null;
    title: string;
    severity: Severity;
    packageName: string;
    confidence: "manifest" | "text-mention";
  } | null;
  roadmapNote?: string | null;
}

export interface Comment {
  id: string;
  reportId: string;
  authorId: string;
  body: string;
  createdAt: string;
  authorName: string;
  authorRole: Role;
}
