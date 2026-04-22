import type { ScanResult, ReactComponentSummary } from "../../core/scan-result";

export interface SectionData {
  id: string;
  title: string;
  description?: string;
  items?: readonly unknown[];
  data?: Record<string, unknown>;
}

export interface ComponentDetailEntry {
  filePath: string;
  fileName: string;
  exportName?: string;
  kind: ReactComponentSummary["kind"];
  usesJSX: boolean;
  hooksUsed: string[];
  lineCount: number;
  importCount: number;
  findingCount: number;
  highestSeverity: ReactComponentSummary["highestSeverity"];
  findings: ReactComponentSummary["findings"];
}

export interface ComponentsExplorerItem {
  filePath: string;
  fileName: string;
  exportName?: string;
  kind: ReactComponentSummary["kind"];
  lineCount: number;
  importCount: number;
  hooksCount: number;
  findingCount: number;
  highestSeverity: ReactComponentSummary["highestSeverity"];
  triggeredRuleIds: string[];
  searchText: string;
}

export interface PatternData {
  patterns: Record<string, unknown>;
  meta: { totalPatterns: number };
}

export function normalizePath(p: string): string {
  return (p ?? "").replace(/\\/g, "/");
}

export function buildComponentDetailsMap(
  result: ScanResult
): Readonly<Record<string, ComponentDetailEntry>> {
  const map: Record<string, ComponentDetailEntry> = {};
  for (const c of result.components ?? []) {
    const key = normalizePath(c.filePath);
    const parts = key.split("/");
    const fileName = parts[parts.length - 1] || key || "Component";
    map[key] = {
      filePath: c.filePath,
      fileName,
      exportName: c.exportName,
      kind: c.kind,
      usesJSX: c.usesJSX,
      hooksUsed: c.hooksUsed,
      lineCount: c.lineCount,
      importCount: c.importCount,
      findingCount: c.findingCount,
      highestSeverity: c.highestSeverity,
      findings: c.findings ?? [],
    };
  }
  return Object.freeze(map);
}

function buildExplorerSearchText(item: ComponentsExplorerItem): string {
  const parts = [
    item.filePath,
    item.fileName,
    item.exportName ?? "",
    item.kind,
    item.highestSeverity,
    ...item.triggeredRuleIds,
  ]
    .filter(Boolean)
    .join(" ");
  return parts.toLowerCase();
}

export function buildComponentsExplorerItems(result: ScanResult): ComponentsExplorerItem[] {
  const items: ComponentsExplorerItem[] = (result.components ?? []).map((c) => {
    const key = normalizePath(c.filePath);
    const parts = key.split("/");
    const fileName = parts[parts.length - 1] || key || "Component";
    const triggeredRuleIds = Array.from(new Set((c.findings ?? []).map((f) => f.ruleId))).sort();
    const item: ComponentsExplorerItem = {
      filePath: c.filePath,
      fileName,
      exportName: c.exportName,
      kind: c.kind,
      lineCount: c.lineCount,
      importCount: c.importCount,
      hooksCount: c.hooksUsed?.length ?? 0,
      findingCount: c.findingCount,
      highestSeverity: c.highestSeverity,
      triggeredRuleIds,
      searchText: "",
    };
    item.searchText = buildExplorerSearchText(item);
    return item;
  });
  return items;
}

export function prepareSections(
  result: ScanResult,
  extras?: { componentsExplorerItems?: readonly ComponentsExplorerItem[] }
): SectionData[] {
  const explorerItems = extras?.componentsExplorerItems ?? buildComponentsExplorerItems(result);
  return [
    {
      id: "scores",
      title: "Workspace",
      data: {
        workspacePath: result.workspacePath,
        generatedAt: result.generatedAt,
        summary: result.workspaceSummary,
        projectCount: result.projects?.length ?? 0,
      },
    },
    {
      id: "components-explorer",
      title: "Component Explorer",
      description: "Search, filter, and triage React components detected in this workspace.",
      items: explorerItems,
      data: {
        totalComponents: result.workspaceSummary.componentCount,
      },
    },
    {
      id: "rules",
      title: "Rules",
      data: {
        ruleViolationCounts: result.ruleViolationCounts ?? {},
        ruleToAffectedComponents: result.ruleToAffectedComponents ?? {},
      },
    },
  ];
}

