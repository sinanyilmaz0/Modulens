import { createHash, randomUUID } from "crypto";
import * as fs from "fs";
import * as path from "path";
import { ModulensError } from "./modulens-error";
import type { ScanResult } from "./scan-result";
import type {
  SectionData,
  ComponentDetailEntry,
  ComponentsExplorerItem,
  PatternData,
} from "../report/html/html-report-presenter";
import {
  buildComponentDetailsMap,
  buildComponentsExplorerItems,
  prepareSections,
} from "../report/html/html-report-presenter";
import { buildPatternData } from "../report/html/pattern-data-builder";

export const CURRENT_SNAPSHOT_VERSION = 1;

export interface ReportMeta {
  runId: string;
  workspacePath: string;
  generatedAt: string;
  analyzerVersion: string;
  snapshotHash: string;
}

export interface AnalysisSnapshot {
  readonly snapshotVersion: number;
  readonly runId: string;
  readonly workspacePath: string;
  readonly generatedAt: string;
  readonly analyzerVersion: string;
  readonly snapshotHash: string;
  readonly meta: ReportMeta;
  readonly result: ScanResult;
  /** Precomputed section data for all report pages (UI-ready). */
  readonly sections: readonly SectionData[];
  /** Precomputed component details map for drawer/modal. */
  readonly componentDetailsMap: Readonly<Record<string, ComponentDetailEntry>>;
  /** Precomputed explorer items for Components page list. */
  readonly componentsExplorerItems: readonly ComponentsExplorerItem[];
  /** Precomputed pattern data for Patterns page (may be empty/stub). */
  readonly patternData: PatternData;
}

function getAnalyzerVersion(): string {
  try {
    const pkgPath = path.resolve(__dirname, "../../package.json");
    const content = fs.readFileSync(pkgPath, "utf-8");
    const pkg = JSON.parse(content) as { version?: string };
    return typeof pkg?.version === "string" && pkg.version.length > 0 ? pkg.version : "0.0.0";
  } catch {
    return "0.0.0";
  }
}

function computeSnapshotHash(data: {
  snapshotVersion: number;
  workspacePath: string;
  generatedAt: string;
  result: ScanResult;
}): string {
  const canonical = JSON.stringify({
    snapshotVersion: data.snapshotVersion,
    workspacePath: data.workspacePath,
    generatedAt: data.generatedAt,
    workspaceSummary: data.result.workspaceSummary,
    ruleViolationCounts: data.result.ruleViolationCounts,
    componentCount: data.result.components.length,
    projectCount: data.result.projects.length,
  });
  return createHash("sha256").update(canonical).digest("hex").slice(0, 16);
}

export function createAnalysisSnapshot(result: ScanResult, analyzerVersion?: string): AnalysisSnapshot {
  const runId = randomUUID();
  const analyzerVer = analyzerVersion ?? getAnalyzerVersion();

  const componentDetailsMap = buildComponentDetailsMap(result);
  const componentsExplorerItems = buildComponentsExplorerItems(result);
  const sections = prepareSections(result, {
    componentsExplorerItems,
  });
  const patternData: PatternData = buildPatternData({
    result,
    componentDetailsMap,
  });

  const withoutHash = {
    snapshotVersion: CURRENT_SNAPSHOT_VERSION,
    runId,
    workspacePath: result.workspacePath,
    generatedAt: result.generatedAt,
    analyzerVersion: analyzerVer,
    result,
    sections,
    componentDetailsMap,
    componentsExplorerItems,
    patternData,
  } as const;

  const snapshotHash = computeSnapshotHash(withoutHash);
  const meta: ReportMeta = {
    runId,
    workspacePath: result.workspacePath,
    generatedAt: result.generatedAt,
    analyzerVersion: analyzerVer,
    snapshotHash,
  };

  return Object.freeze({
    ...withoutHash,
    snapshotHash,
    meta,
  });
}

export function parseSnapshot(json: string): AnalysisSnapshot {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (err) {
    throw new ModulensError(
      "Could not parse snapshot. Check file is valid JSON.",
      "JSON_PARSE_ERROR",
      err
    );
  }
  return parsed as AnalysisSnapshot;
}

