import type { StructureAnalysisResult } from "./structure-models";

export interface WorkspaceSummary {
  projectCount: number;
  componentCount: number;
  riskLevel: "Low" | "Medium" | "High" | "Critical";
  totalFindings: number;
}

export interface ReactProjectSummary {
  packageRoot: string;
  packageName?: string;
  detectedBy: string[];
  sourceRoots: string[];
}

export interface ReactComponentSummary {
  filePath: string;
  exportName?: string;
  kind: "function" | "class" | "unknown";
  usesJSX: boolean;
  hooksUsed: string[];
  lineCount: number;
  importCount: number;
  findingCount: number;
  highestSeverity: "info" | "warning" | "high" | "critical" | "none";
  findings: {
    ruleId: string;
    severity: "info" | "warning" | "high" | "critical";
    message: string;
  }[];
}

export interface ScanResult {
  workspacePath: string;
  generatedAt: string;
  workspaceSummary: WorkspaceSummary;
  projects: ReactProjectSummary[];
  components: ReactComponentSummary[];
  ruleViolationCounts: Record<string, number>;
  /** Per-rule affected component file paths (for Rules page workspace impact). */
  ruleToAffectedComponents?: Record<string, string[]>;
  /** Workspace-level structure concerns derived from file/folder signals. */
  structureConcerns?: StructureAnalysisResult;
  warningsAndRecommendations: string[];
}

