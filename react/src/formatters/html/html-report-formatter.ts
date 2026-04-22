import type { Formatter } from "../types";
import type { AnalysisSnapshot } from "../../core/analysis-snapshot";
import { precomputeSnapshotComparisons } from "../../report/snapshot-compare-precompute";
import {
  filterSummariesForWorkspace,
  listWorkspaceSnapshotSummaries,
} from "../../report/snapshot-history";
import { renderHtmlReport } from "./html-report-view";

export class HtmlReportFormatter implements Formatter {
  format(snapshot: AnalysisSnapshot): string {
    const raw = listWorkspaceSnapshotSummaries(snapshot.meta.workspacePath, {
      excludeSnapshotHash: snapshot.snapshotHash,
    });
    const snapshotHistory = filterSummariesForWorkspace(raw, snapshot.meta.workspacePath);
    const snapshotComparisons = precomputeSnapshotComparisons(snapshot, snapshotHistory);
    return renderHtmlReport(snapshot, { snapshotHistory, snapshotComparisons });
  }
}

