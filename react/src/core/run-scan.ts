import * as fs from "fs";
import * as path from "path";
import { globSync } from "glob";
import type { AnalysisSnapshot } from "./analysis-snapshot";
import { createAnalysisSnapshot } from "./analysis-snapshot";
import type { ScanResult } from "./scan-result";
import type { ReactProjectSummary, ReactComponentSummary } from "./scan-result";
import { findReactProjects } from "../react/workspace/react-workspace-reader";
import { analyzeReactComponentFile } from "../react/component-analyzer";
import { computeStructureConcerns } from "./structure-analyzer";

function highestSeverityFor(findings: { severity: "info" | "warning" | "high" | "critical" }[]): "info" | "warning" | "high" | "critical" | "none" {
  let level: "none" | "info" | "warning" | "high" | "critical" = "none";
  for (const f of findings) {
    if (f.severity === "critical") return "critical";
    if (f.severity === "high") level = level === "critical" ? "critical" : "high";
    if (f.severity === "warning" && level === "none") level = "warning";
    if (f.severity === "info" && level === "none") level = "info";
  }
  return level;
}

function riskLevelFromSeverities(sevs: ("info" | "warning" | "high" | "critical" | "none")[]): "Low" | "Medium" | "High" | "Critical" {
  if (sevs.includes("critical")) return "Critical";
  if (sevs.includes("high")) return "High";
  if (sevs.includes("warning")) return "Medium";
  return "Low";
}

function resolveWorkspacePath(workspacePath: string): string {
  return path.resolve(workspacePath);
}

function fileExists(p: string): boolean {
  try {
    return fs.existsSync(p);
  } catch {
    return false;
  }
}

export async function runScan(workspacePath: string): Promise<AnalysisSnapshot | null> {
  const workspaceRootAbsolute = resolveWorkspacePath(workspacePath);
  const projects = findReactProjects(workspaceRootAbsolute);
  if (projects.length === 0) {
    return null;
  }

  const projectSummaries: ReactProjectSummary[] = projects.map((p) => ({
    packageRoot: p.packageRootAbsolute,
    packageName: p.packageName,
    detectedBy: p.detectedBy,
    sourceRoots: p.sourceRoots.map((r) => path.relative(workspaceRootAbsolute, r) || "."),
  }));

  const components: ReactComponentSummary[] = [];
  const ruleViolationCounts: Record<string, number> = {};
  const ruleToAffectedComponents = new Map<string, Set<string>>();

  for (const project of projects) {
    for (const sourceRoot of project.sourceRoots) {
      if (!fileExists(sourceRoot)) continue;

      const filePaths = globSync("**/*.{ts,tsx,js,jsx}", {
        cwd: sourceRoot,
        absolute: true,
        nodir: true,
        ignore: [
          "**/node_modules/**",
          "**/dist/**",
          "**/.modulens/**",
          "**/*.d.ts",
          "**/*.spec.*",
          "**/*.test.*",
        ],
      });

      for (const abs of filePaths) {
        const analyzed = analyzeReactComponentFile(abs);
        if (!analyzed) continue;

        for (const f of analyzed.findings) {
          ruleViolationCounts[f.ruleId] = (ruleViolationCounts[f.ruleId] ?? 0) + 1;
          const relPath = path.relative(workspaceRootAbsolute, analyzed.filePath) || analyzed.filePath;
          const set = ruleToAffectedComponents.get(f.ruleId) ?? new Set<string>();
          set.add(relPath);
          ruleToAffectedComponents.set(f.ruleId, set);
        }

        const highestSeverity = highestSeverityFor(analyzed.findings);
        components.push({
          filePath: path.relative(workspaceRootAbsolute, analyzed.filePath) || analyzed.filePath,
          exportName: analyzed.exportName,
          kind: analyzed.kind,
          usesJSX: analyzed.usesJSX,
          hooksUsed: analyzed.hooksUsed,
          lineCount: analyzed.lineCount,
          importCount: analyzed.importCount,
          findingCount: analyzed.findings.length,
          highestSeverity,
          findings: analyzed.findings,
        });
      }
    }
  }

  const now = new Date().toISOString();
  const totalFindings = components.reduce((acc, c) => acc + c.findingCount, 0);
  const risk = riskLevelFromSeverities(components.map((c) => c.highestSeverity));

  const result: ScanResult = {
    workspacePath: workspaceRootAbsolute,
    generatedAt: now,
    workspaceSummary: {
      projectCount: projectSummaries.length,
      componentCount: components.length,
      riskLevel: risk,
      totalFindings,
    },
    projects: projectSummaries,
    components,
    ruleViolationCounts,
    ruleToAffectedComponents: Object.fromEntries(
      Array.from(ruleToAffectedComponents.entries()).map(([k, v]) => [k, Array.from(v)])
    ),
    structureConcerns: computeStructureConcerns({
      componentPaths: components.map((c) => c.filePath),
      components,
    }),
    warningsAndRecommendations: [],
  };

  return createAnalysisSnapshot(result);
}

