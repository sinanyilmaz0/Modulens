import type { Formatter } from "./types";
import type { AnalysisSnapshot } from "../core/analysis-snapshot";

export class JsonFormatter implements Formatter {
  format(snapshot: AnalysisSnapshot): string {
    return JSON.stringify(snapshot, null, 2);
  }
}

