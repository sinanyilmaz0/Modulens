import * as fs from "fs";
import { parseSnapshot } from "../core/analysis-snapshot";
import type { AnalysisSnapshot } from "../core/analysis-snapshot";
import type { SnapshotSummary } from "./snapshot-history";

export interface SnapshotComparison {
  snapshotHash: string;
  generatedAt: string;
  deltas: {
    componentCount: number;
    totalFindings: number;
    projectCount: number;
    riskLevelChanged: boolean;
  };
  previous: {
    componentCount: number;
    totalFindings: number;
    projectCount: number;
    riskLevel: string;
  };
}

function readSnapshotFromFile(absolutePath: string): AnalysisSnapshot | null {
  try {
    const raw = fs.readFileSync(absolutePath, "utf-8");
    return parseSnapshot(raw);
  } catch {
    return null;
  }
}

export function precomputeSnapshotComparisons(
  current: AnalysisSnapshot,
  history: SnapshotSummary[],
  options?: { limit?: number }
): SnapshotComparison[] {
  const limit = options?.limit ?? 20;
  const comparisons: SnapshotComparison[] = [];

  for (const h of history.slice(0, limit)) {
    const prev = readSnapshotFromFile(h.absolutePath);
    if (!prev) continue;

    const curSummary = current.result.workspaceSummary;
    const prevSummary = prev.result.workspaceSummary;

    comparisons.push({
      snapshotHash: prev.snapshotHash,
      generatedAt: prev.generatedAt,
      deltas: {
        componentCount: curSummary.componentCount - prevSummary.componentCount,
        totalFindings: curSummary.totalFindings - prevSummary.totalFindings,
        projectCount: curSummary.projectCount - prevSummary.projectCount,
        riskLevelChanged: curSummary.riskLevel !== prevSummary.riskLevel,
      },
      previous: {
        componentCount: prevSummary.componentCount,
        totalFindings: prevSummary.totalFindings,
        projectCount: prevSummary.projectCount,
        riskLevel: prevSummary.riskLevel,
      },
    });
  }

  return comparisons;
}

