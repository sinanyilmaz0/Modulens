import * as fs from "fs";
import * as path from "path";
import { getSnapshotDirectory } from "../cli/snapshot-file";
import { parseSnapshot } from "../core/analysis-snapshot";
import type { AnalysisSnapshot } from "../core/analysis-snapshot";

export interface SnapshotSummary {
  absolutePath: string;
  snapshotHash: string;
  generatedAt: string;
  analyzerVersion: string;
  workspacePath: string;
}

export function listWorkspaceSnapshotSummaries(
  workspaceRootAbsolute: string,
  options?: { excludeSnapshotHash?: string }
): SnapshotSummary[] {
  const dir = getSnapshotDirectory(workspaceRootAbsolute);
  let entries: string[] = [];
  try {
    entries = fs.readdirSync(dir);
  } catch {
    return [];
  }

  const summaries: SnapshotSummary[] = [];
  for (const name of entries) {
    if (!name.endsWith(".json")) continue;
    const abs = path.join(dir, name);
    let raw: string;
    try {
      raw = fs.readFileSync(abs, "utf-8");
    } catch {
      continue;
    }
    let snap: AnalysisSnapshot;
    try {
      snap = parseSnapshot(raw);
    } catch {
      continue;
    }
    if (options?.excludeSnapshotHash && snap.snapshotHash === options.excludeSnapshotHash) {
      continue;
    }
    summaries.push({
      absolutePath: abs,
      snapshotHash: snap.snapshotHash,
      generatedAt: snap.generatedAt,
      analyzerVersion: snap.analyzerVersion,
      workspacePath: snap.workspacePath,
    });
  }

  summaries.sort((a, b) => b.generatedAt.localeCompare(a.generatedAt));
  return summaries;
}

export function filterSummariesForWorkspace(
  summaries: SnapshotSummary[],
  workspacePath: string
): SnapshotSummary[] {
  return summaries.filter((s) => s.workspacePath === workspacePath);
}

