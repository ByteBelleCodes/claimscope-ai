export type Role = "USER" | "ADJUSTER";

export type ClaimType = "HOMEOWNERS" | "AUTO" | "THEFT" | "LIABILITY" | "OTHER";

export type ClaimStatus =
  | "SUBMITTED"
  | "TRIAGING"
  | "IN_REVIEW"
  | "ESCALATED_SIU"
  | "APPROVED"
  | "DENIED"
  | "CLOSED";

export interface UserSummary {
  id: number;
  fullName: string;
  email: string;
  role: Role;
}

export interface AuthResponse {
  token: string;
  user: UserSummary;
}

export interface Policy {
  id: number;
  policyNumber: string;
  policyholderName: string;
  lineOfBusiness: string;
  filename: string;
  chunkCount: number;
  createdAt: string;
}

export interface PolicyCitation {
  clause: string;
  excerpt: string;
  relevanceScore: number;
}

export interface QaResponse {
  policyNumber: string;
  question: string;
  answer: string;
  citations: PolicyCitation[];
  provider: string;
  confidence: number;
}

export interface TriageReport {
  severityScore: number;
  severityLevel: string;
  fraudRiskScore: number;
  fraudRiskLevel: string;
  recommendedAction: string;
  coverageStatus: string;
  coverageGaps: string[];
  redFlags: string[];
  policyCitations: PolicyCitation[];
  summary: string;
  provider: string;
  processedAt: string;
}

export interface Claim {
  id: number;
  claimNumber: string;
  idempotencyKey: string;
  policyNumber: string;
  submittedByEmail: string;
  submittedByName: string;
  claimType: ClaimType;
  incidentDate: string;
  estimatedAmount: number;
  description: string;
  status: ClaimStatus;
  adjusterNotes: string | null;
  triageReport: TriageReport | null;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardMetrics {
  totalClaims: number;
  pendingTriage: number;
  inReview: number;
  escalatedSiu: number;
  approved: number;
  denied: number;
  averageSeverityScore: number;
  averageFraudRiskScore: number;
  totalEstimatedExposure: number;
  claimsByStatus: Record<string, number>;
  claimsByType: Record<string, number>;
}
