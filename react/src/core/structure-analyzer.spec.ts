import { strict as assert } from "node:assert";
import { computeStructureConcerns } from "./structure-analyzer";
import type { ScanResult, ReactComponentSummary } from "./scan-result";
import { createAnalysisSnapshot } from "./analysis-snapshot";
import { renderHtmlReport } from "../formatters/html/html-report-view";

console.log("core/structure-analyzer");

function test(name: string, fn: () => void): void {
  try {
    fn();
    console.log(`  ✓ ${name}`);
  } catch (e) {
    console.error(`  ✗ ${name}`);
    throw e;
  }
}

function mkComponent(filePath: string, exportName?: string, ruleId?: string): ReactComponentSummary {
  return {
    filePath,
    exportName,
    kind: "function",
    usesJSX: true,
    hooksUsed: [],
    lineCount: 120,
    importCount: 5,
    findingCount: ruleId ? 1 : 0,
    highestSeverity: ruleId ? "warning" : "none",
    findings: ruleId
      ? [
          {
            ruleId,
            severity: "warning",
            message: "test finding",
          },
        ]
      : [],
  };
}

test("computeStructureConcerns detects shared-dumping-risk and suspicious-placement", () => {
  const sharedFiles: ReactComponentSummary[] = [];
  for (let i = 0; i < 21; i++) {
    const suffix = i % 3 === 0 ? "Page" : i % 3 === 1 ? "List" : "Detail";
    sharedFiles.push(
      mkComponent(
        `src/shared/components/User${suffix}${i}.tsx`,
        `User${suffix}${i}`,
        i % 2 === 0 ? "component-size" : undefined
      )
    );
  }
  const other = [
    mkComponent("src/features/billing/pages/BillingPage.tsx", "BillingPage"),
    mkComponent("src/features/billing/components/InvoiceList.tsx", "InvoiceList"),
  ];

  const components = [...sharedFiles, ...other];
  const out = computeStructureConcerns({
    componentPaths: components.map((c) => c.filePath),
    components,
  });

  const types = new Set(out.concerns.map((c) => c.concernType));
  assert.ok(types.has("shared-dumping-risk"));
  assert.ok(types.has("suspicious-placement"));

  const susp = out.concerns.find((c) => c.concernType === "suspicious-placement");
  assert.ok(susp);
  assert.ok((susp.affectedPaths ?? []).some((p) => p.includes("src/shared/components")));
  assert.ok((susp.suspiciousPlacementDetails ?? []).length > 0);
});

test("HTML report injects structure globals and renders Structure page content", () => {
  const components = [
    mkComponent("src/shared/components/AdminPage1.tsx", "AdminPage1", "component-size"),
    mkComponent("src/shared/components/AdminPage2.tsx", "AdminPage2"),
    mkComponent("src/shared/components/AdminPage3.tsx", "AdminPage3"),
    mkComponent("src/shared/components/AdminDetail1.tsx", "AdminDetail1"),
    mkComponent("src/shared/components/AdminList1.tsx", "AdminList1"),
    mkComponent("src/features/admin/pages/DashboardPage.tsx", "DashboardPage"),
  ];

  const result: ScanResult = {
    workspacePath: "C:/tmp/ws",
    generatedAt: new Date().toISOString(),
    workspaceSummary: { projectCount: 1, componentCount: components.length, riskLevel: "Low", totalFindings: 1 },
    projects: [{ packageRoot: "C:/tmp/ws", detectedBy: ["test"], sourceRoots: ["src"] }],
    components,
    ruleViolationCounts: { "component-size": 1 },
    ruleToAffectedComponents: { "component-size": ["src/shared/components/AdminPage.tsx"] },
    structureConcerns: computeStructureConcerns({
      componentPaths: components.map((c) => c.filePath),
      components,
    }),
    warningsAndRecommendations: [],
  };

  assert.ok(result.structureConcerns, "expected structureConcerns to be present for smoke test");
  assert.ok(
    result.structureConcerns.concerns.length > 0,
    "expected at least one structure concern for smoke test"
  );

  const snapshot = createAnalysisSnapshot(result, "0.0.0-test");
  const html = renderHtmlReport(snapshot, { snapshotHistory: [], snapshotComparisons: [] });

  assert.ok(html.includes('id="page-structure"'));
  assert.ok(html.includes('id="structure-concerns-list"'));
  assert.ok(html.includes("window.__STRUCTURE_BY_TYPE__"));
  assert.ok(html.includes("window.__STRUCTURE_TO_PATHS__"));
  assert.ok(html.includes("structure-btn-view"));
});

