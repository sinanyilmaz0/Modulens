export type StructureConcernType =
  | "deep-nesting"
  | "shared-dumping-risk"
  | "generic-folder-overuse"
  | "suspicious-placement"
  | "feature-boundary-blur"
  | "folder-density-concern";

export type StructureConcernConfidence = "low" | "medium" | "high";

export type StructureConcernImpact = "low" | "medium" | "high";

export type RefactorEffortEstimate = "low" | "medium" | "high";

export interface AffectedAreaWithCount {
  area: string;
  count: number;
}

export interface SuspiciousPlacementDetail {
  path: string;
  currentLocation: string;
  likelyOwningFeature: string | null;
  whySuspicious: string;
  suggestedMoveDirection: string;
  dominantIssue?: string;
}

export interface RefactorOption {
  id: string;
  label: string;
  description: string;
  whenToUse: string;
}

export interface StructureConcern {
  concernType: StructureConcernType;
  affectedPaths: string[];
  affectedCount: number;
  explanation: string;
  whyItMatters: string;
  refactorDirection: string;
  samplePaths: string[];
  affectedAreas?: string[];
  affectedAreasWithCounts?: AffectedAreaWithCount[];
  confidence: StructureConcernConfidence;
  impact?: StructureConcernImpact;
  effortEstimate?: RefactorEffortEstimate;
  whyFlaggedHere?: string;
  suspiciousPlacementDetails?: SuspiciousPlacementDetail[];
  refactorOptions?: RefactorOption[];
}

export interface StructureAnalysisResult {
  concerns: StructureConcern[];
  totalConcerns: number;
  categoryCount: number;
  mostCommonType?: StructureConcernType;
  mostCommonShare?: number;
  highConfidenceCount: number;
  mostAffectedArea?: string;
  primaryStructuralSmell?: StructureConcernType;
  insightSentence?: string;
}

