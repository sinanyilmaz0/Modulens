import type { AnalysisSnapshot } from "../core/analysis-snapshot";

export type OutputFormat = "json" | "html";

export interface Formatter {
  format(snapshot: AnalysisSnapshot): string;
}

