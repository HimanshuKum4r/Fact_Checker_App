/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum ClaimCategory {
  STATISTIC = "STATISTIC",
  PERCENTAGE = "PERCENTAGE",
  DATE = "DATE",
  FINANCIAL = "FINANCIAL",
  TECHNICAL = "TECHNICAL",
  GENERAL = "GENERAL"
}

export interface Claim {
  id: string;
  text: string;
  category: ClaimCategory;
  context: string;
}

export interface TrustSource {
  title: string;
  url: string;
  domain: string;
  authorityScore: number; // 0-100 based on gvt/edu (.gov, .edu, .org, .mil etc.) and known publishers
  trustRating: "HIGH" | "MEDIUM" | "LOW";
}

export interface VerificationResult {
  claimId: string;
  status: "Verified" | "Inaccurate" | "False" | "Unverified";
  reasoning: string;
  correctedFact?: string;
  evidenceSummary: string;
  sources: TrustSource[];
  confidenceScore: number; // 0-100 calculated engine
  recencyScore: number; // 0-100 relative to 2026/latest events
  agreementScore: number; // 0-100 match percentage
}

export interface VerificationReport {
  id: string;
  fileName: string;
  fileSize: string;
  compiledAt: string;
  totalClaims: number;
  verifiedCount: number;
  inaccurateCount: number;
  falseCount: number;
  unverifiedCount: number;
  averageConfidence: number;
  claims: Claim[];
  results: Record<string, VerificationResult>;
  outdatedFactsCount: number;
  executiveSummary: string;
}

export interface PipelineProgress {
  step: "idle" | "parsing" | "extracting" | "searching" | "verifying" | "scoring" | "completed" | "error";
  progress: number; // percentage
  message: string;
}
