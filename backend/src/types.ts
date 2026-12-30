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

export interface UserRow {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: Role;
  bio: string | null;
  companyName: string | null;
  website: string | null;
  createdAt: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}
