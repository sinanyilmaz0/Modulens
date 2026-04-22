import type { ScanResult, ReactComponentSummary } from "../../core/scan-result";
import type { PatternData } from "./html-report-presenter";

export type RefactorPhase = 1 | 2 | 3 | 4;
export type ImpactLevel = "High" | "Medium" | "Low";
export type EffortLevel = "Small" | "Medium" | "Large";
export type RoiLabel = "High ROI" | "Medium ROI" | "Low coordination" | "Cross-cutting";

export interface TopRefactorTarget {
  componentName: string;
  filePath: string;
  shortPath: string;
  lineCount: number;
  dependencyCount: number;
  findingCount: number;
  highestSeverity: ReactComponentSummary["highestSeverity"];
  impact: ImpactLevel;
  effort: EffortLevel;
  phase: RefactorPhase;
  roiLabel: RoiLabel;
  whyInThisPhase: string;
  whyPrioritized: string;
  refactorSteps: string[];
}

export interface QuickWinCatalogItem {
  issueName: string;
  affectedCount: number;
  explanation: string;
  suggestedFix: string;
  quickWinRationale: string;
  phase: RefactorPhase;
  whyInThisPhase: string;
  coordinationLabels: string[];
}

export interface ExtractionOpportunity {
  patternName: string;
  componentCount: number;
  whyThisMatters: string;
  recommendedExtractions: string[];
  expectedBenefit: string;
  phase: RefactorPhase;
  coordinationLabels: string[];
}

export interface PlannerPhaseFacts {
  hasQuickWins: boolean;
  hasPhase1Targets: boolean;
  hasPhase2Targets: boolean;
  hasPhase3Work: boolean;
  suggestedPhase?: 1 | 2 | 3;
}

export interface PlannerRoiHints {
  bestImmediateStartLabel?: string;
  bestLaterStageExtractionLabel?: string;
}

export interface PlannerFirstStep {
  label: string;
  phase: RefactorPhase;
  type: "quick-win" | "target" | "extraction";
  actionableCopy?: string;
}

export interface PlanningSummaryStrings {
  bestStartingPoint: string;
  whyStartHere: string;
  whatUnlocksLater?: string;
  whereToStart: string;
  whatComesNext?: string;
  crossCuttingNote?: string;
}

export interface PlannerData {
  topTargets: TopRefactorTarget[];
  quickWins: QuickWinCatalogItem[];
  extractions: ExtractionOpportunity[];
  phaseFacts: PlannerPhaseFacts;
  roiHints: PlannerRoiHints;
  firstSteps: PlannerFirstStep[];
  summaryStrings: PlanningSummaryStrings;
}

function normalizePath(p: string): string {
  return (p ?? "").replace(/\\/g, "/");
}

function shortPathForDisplay(filePath: string, workspacePath?: string): string {
  let p = normalizePath(filePath);
  if (workspacePath) {
    const ws = normalizePath(workspacePath).replace(/\/$/, "");
    if (p.startsWith(ws + "/")) p = p.slice(ws.length + 1);
  }
  const segments = p.split("/").filter(Boolean);
  if (segments.length > 3) return segments.slice(-2).join("/");
  return p || filePath;
}

function severityWeight(s: ReactComponentSummary["highestSeverity"]): number {
  if (s === "critical") return 50;
  if (s === "high") return 20;
  if (s === "warning") return 5;
  if (s === "info") return 1;
  return 0;
}

function computeImpactLevel(args: {
  highestSeverity: ReactComponentSummary["highestSeverity"];
  lineCount: number;
  findingCount: number;
}): ImpactLevel {
  const sevScore = severityWeight(args.highestSeverity);
  const sizeScore = args.lineCount > 800 ? 3 : args.lineCount > 400 ? 2 : args.lineCount > 200 ? 1 : 0;
  const findingScore = args.findingCount > 10 ? 3 : args.findingCount > 5 ? 2 : args.findingCount > 0 ? 1 : 0;
  const total = (sevScore >= 20 ? 3 : sevScore >= 5 ? 2 : sevScore > 0 ? 1 : 0) + sizeScore + findingScore;
  if (total >= 7) return "High";
  if (total >= 3) return "Medium";
  return "Low";
}

function computeEffortLevel(args: { lineCount: number; dependencyCount: number }): EffortLevel {
  if (args.lineCount > 800 || args.dependencyCount > 25) return "Large";
  if (args.lineCount > 350 || args.dependencyCount > 12) return "Medium";
  return "Small";
}

function computePhase(args: {
  impact: ImpactLevel;
  effort: EffortLevel;
  isCrossCutting: boolean;
}): RefactorPhase {
  if (args.isCrossCutting) return 3;
  if (args.impact === "High" && args.effort === "Small") return 1;
  if (args.impact === "High" && args.effort !== "Small") return 2;
  if (args.impact === "Medium" && args.effort === "Small") return 1;
  if (args.impact === "Medium") return 2;
  return 1;
}

function computeRoiLabel(args: { phase: RefactorPhase; isCrossCutting: boolean; impact: ImpactLevel; effort: EffortLevel }): RoiLabel {
  if (args.isCrossCutting) return "Cross-cutting";
  if (args.phase === 1) return "Low coordination";
  if (args.impact === "High" && args.effort === "Small") return "High ROI";
  return "Medium ROI";
}

function whyInThisPhase(phase: RefactorPhase, roi: RoiLabel): string {
  if (roi === "Cross-cutting") return "Phase 3: cross-cutting work";
  if (phase === 1) return "Phase 1: safe start";
  if (phase === 2) return "Phase 2: high-impact";
  if (phase === 3) return "Phase 3: cross-cutting";
  return "Phase 4: structural";
}

function compareNum(a: number, b: number): number {
  return a === b ? 0 : a < b ? -1 : 1;
}

export function computePlannerPhaseFacts(
  topTargets: TopRefactorTarget[],
  quickWins: QuickWinCatalogItem[],
  extractions: ExtractionOpportunity[]
): PlannerPhaseFacts {
  const hasQuickWins = quickWins.length > 0;
  const hasPhase1Targets = topTargets.some((t) => t.phase === 1);
  const hasPhase2Targets = topTargets.some((t) => t.phase === 2);
  const hasPhase3Work = topTargets.some((t) => t.phase === 3) || extractions.length > 0;

  let suggestedPhase: 1 | 2 | 3 | undefined;
  if (hasQuickWins || hasPhase1Targets) suggestedPhase = 1;
  else if (hasPhase2Targets) suggestedPhase = 2;
  else if (hasPhase3Work) suggestedPhase = 3;

  return { hasQuickWins, hasPhase1Targets, hasPhase2Targets, hasPhase3Work, suggestedPhase };
}

export function computePlannerRoiHints(
  topTargets: TopRefactorTarget[],
  quickWins: QuickWinCatalogItem[],
  extractions: ExtractionOpportunity[]
): PlannerRoiHints {
  const facts = computePlannerPhaseFacts(topTargets, quickWins, extractions);
  let bestImmediateStartLabel: string | undefined;
  let bestLaterStageExtractionLabel: string | undefined;

  if (facts.hasQuickWins && quickWins[0]) {
    bestImmediateStartLabel = `${quickWins[0].issueName} (${quickWins[0].affectedCount} affected)`;
  } else if (facts.hasPhase1Targets) {
    const t = topTargets.find((x) => x.phase === 1);
    if (t) bestImmediateStartLabel = t.componentName;
  } else if (facts.hasPhase2Targets) {
    const t = topTargets.find((x) => x.phase === 2);
    if (t) bestImmediateStartLabel = t.componentName;
  } else if (facts.hasPhase3Work && extractions[0]) {
    bestImmediateStartLabel = `${extractions[0].patternName} (${extractions[0].componentCount} components)`;
  } else if (topTargets[0]) {
    bestImmediateStartLabel = topTargets[0].componentName;
  }

  const hasEarlierPhaseWork = facts.hasQuickWins || facts.hasPhase1Targets || facts.hasPhase2Targets;
  if (hasEarlierPhaseWork && extractions.length > 0) {
    const best = [...extractions].sort((a, b) => b.componentCount - a.componentCount)[0];
    bestLaterStageExtractionLabel = `${best.patternName} (${best.componentCount} components)`;
  }

  return { bestImmediateStartLabel, bestLaterStageExtractionLabel };
}

export function computeFirstThreeSteps(
  topTargets: TopRefactorTarget[],
  quickWins: QuickWinCatalogItem[],
  extractions: ExtractionOpportunity[]
): PlannerFirstStep[] {
  const steps: PlannerFirstStep[] = [];
  for (const q of quickWins) {
    if (steps.length >= 3) break;
    steps.push({
      label: `${q.issueName} (${q.affectedCount} affected)`,
      phase: 1,
      type: "quick-win",
      actionableCopy: `Fix ${q.issueName}: ${q.suggestedFix}`,
    });
  }
  for (const t of topTargets.filter((x) => x.phase === 1)) {
    if (steps.length >= 3) break;
    steps.push({
      label: t.componentName,
      phase: 1,
      type: "target",
      actionableCopy: t.refactorSteps[0] ? `Refactor ${t.componentName}: ${t.refactorSteps[0]}` : undefined,
    });
  }
  for (const t of topTargets.filter((x) => x.phase === 2)) {
    if (steps.length >= 3) break;
    steps.push({
      label: t.componentName,
      phase: 2,
      type: "target",
      actionableCopy: t.refactorSteps[0] ? `Refactor ${t.componentName}: ${t.refactorSteps[0]}` : undefined,
    });
  }
  for (const e of extractions) {
    if (steps.length >= 3) break;
    steps.push({
      label: `${e.patternName} (${e.componentCount} components)`,
      phase: 3,
      type: "extraction",
      actionableCopy: e.recommendedExtractions[0] ? `Extract ${e.patternName}: ${e.recommendedExtractions[0]}` : undefined,
    });
  }
  return steps.slice(0, 3);
}

export function computePlanningSummaryStrings(
  topTargets: TopRefactorTarget[],
  quickWins: QuickWinCatalogItem[],
  extractions: ExtractionOpportunity[],
  roiHints?: PlannerRoiHints
): PlanningSummaryStrings {
  const facts = computePlannerPhaseFacts(topTargets, quickWins, extractions);
  const bestStartingPoint =
    roiHints?.bestImmediateStartLabel ??
    (quickWins[0]
      ? `${quickWins[0].issueName} (${quickWins[0].affectedCount} affected)`
      : topTargets[0]
        ? topTargets[0].componentName
        : extractions[0]
          ? `${extractions[0].patternName} (${extractions[0].componentCount} components)`
          : "Top refactor targets");

  let whyStartHere = "Use this plan as your execution roadmap.";
  if (facts.hasQuickWins) whyStartHere = "Begin with quick wins to build momentum — low effort, minimal coordination.";
  else if (facts.hasPhase1Targets) whyStartHere = "Start with 1–2 Phase 1 component fixes — low coordination, safe to begin.";
  else if (facts.hasPhase2Targets) whyStartHere = "Start with 1–2 high-impact Phase 2 component fixes.";
  else if (facts.hasPhase3Work) whyStartHere = "Start with 1–2 cross-cutting extractions — no Phase 1–2 refactors detected.";

  let whatUnlocksLater: string | undefined;
  if ((facts.hasQuickWins || facts.hasPhase1Targets) && facts.hasPhase2Targets) {
    whatUnlocksLater = "Then tackle high-impact component refactors (Phase 2).";
  } else if ((facts.hasQuickWins || facts.hasPhase1Targets || facts.hasPhase2Targets) && facts.hasPhase3Work) {
    whatUnlocksLater = "Then consolidate repeated patterns with Phase 3 extractions.";
  }

  let crossCuttingNote: string | undefined;
  if (facts.hasPhase3Work && (facts.hasQuickWins || facts.hasPhase1Targets || facts.hasPhase2Targets)) {
    crossCuttingNote = "Use Phase 3 cross-cutting extractions after local complexity is reduced.";
  } else if (facts.hasPhase3Work) {
    crossCuttingNote = "Your main opportunities are Phase 3 cross-cutting extractions — coordinate with the team before large shared changes.";
  }

  return {
    bestStartingPoint,
    whyStartHere,
    whatUnlocksLater,
    whereToStart: whyStartHere,
    whatComesNext: whatUnlocksLater,
    crossCuttingNote,
  };
}

const QUICK_WIN_CATALOG: Array<{
  id: string;
  issueName: string;
  explanation: string;
  suggestedFix: string;
  quickWinRationale: string;
}> = [
  {
    id: "timer-in-effect-without-cleanup",
    issueName: "Missing timer cleanup",
    explanation: "Effects that create timers without cleanup can leak and fire after unmount.",
    suggestedFix: "Return cleanup from the effect and clear timers (clearTimeout/clearInterval).",
    quickWinRationale: "Low effort, localized change. Prevents leaks and flaky behavior.",
  },
  {
    id: "listener-in-effect-without-cleanup",
    issueName: "Missing listener cleanup",
    explanation: "Effects that register listeners without cleanup can leak and cause duplicate handlers.",
    suggestedFix: "Return cleanup from the effect and removeEventListener / unsubscribe.",
    quickWinRationale: "Low effort, localized change. Prevents duplicate handlers and leaks.",
  },
  {
    id: "effect-missing-cleanup-suspected",
    issueName: "Suspected missing cleanup",
    explanation: "Effect patterns suggest cleanup might be missing (timers/listeners/subscriptions).",
    suggestedFix: "Audit the effect and ensure cleanup covers created resources.",
    quickWinRationale: "Quick validation pass with high payoff for stability.",
  },
  {
    id: "effect-without-deps",
    issueName: "Effect without dependencies",
    explanation: "Missing dependency arrays can cause repeated effects or stale behavior.",
    suggestedFix: "Add correct dependencies or refactor effect into a stable callback/hook.",
    quickWinRationale: "Often mechanical. Prevents repeated side-effects and subtle bugs.",
  },
  {
    id: "async-effect",
    issueName: "Async effect callback",
    explanation: "Async effects can hide race conditions and cleanup hazards.",
    suggestedFix: "Move async logic into an inner function and handle cancellation/cleanup.",
    quickWinRationale: "Small refactor that reduces lifecycle risk.",
  },
];

export function buildQuickWinCatalog(result: ScanResult): QuickWinCatalogItem[] {
  const byRule = result.ruleViolationCounts ?? {};
  const wins: QuickWinCatalogItem[] = [];
  for (const q of QUICK_WIN_CATALOG) {
    const count = byRule[q.id] ?? 0;
    if (count <= 0) continue;
    wins.push({
      issueName: q.issueName,
      affectedCount: count,
      explanation: q.explanation,
      suggestedFix: q.suggestedFix,
      quickWinRationale: q.quickWinRationale,
      phase: 1,
      whyInThisPhase: "Phase 1: safe start",
      coordinationLabels: ["Phase 1", "Safe starting point", "Low coordination"],
    });
  }
  return wins.sort((a, b) => b.affectedCount - a.affectedCount).slice(0, 8);
}

export function buildExtractionOpportunities(args: {
  result: ScanResult;
  patternData: PatternData;
}): ExtractionOpportunity[] {
  const { patternData } = args;
  const entries = Object.values(patternData?.patterns ?? {});
  const items: ExtractionOpportunity[] = entries
    .map((p) => {
      const count = p.meta?.count ?? 0;
      const action = p.meta?.firstAction ?? "";
      const why = `Repeated pattern across ${count} components. Extract once to reduce duplication and align architecture.`;
      const recommended = [
        action || `Start by extracting the first shared building block for ${p.name || p.key}.`,
      ].filter(Boolean);
      return {
        patternName: p.name || p.key,
        componentCount: count,
        whyThisMatters: why,
        recommendedExtractions: recommended,
        expectedBenefit: `Fixes ${count} at once`,
        phase: 3 as const,
        coordinationLabels: ["Phase 3", "Cross-cutting"],
      };
    })
    .filter((x) => x.componentCount >= 2)
    .sort((a, b) => b.componentCount - a.componentCount)
    .slice(0, 10);

  return items;
}

export function buildTopRefactorTargets(result: ScanResult): TopRefactorTarget[] {
  const comps = result.components ?? [];

  const ruleToAffected = result.ruleToAffectedComponents ?? {};
  const crossCuttingPaths = new Set<string>();
  for (const [, paths] of Object.entries(ruleToAffected)) {
    for (const p of paths ?? []) crossCuttingPaths.add(normalizePath(p));
  }

  const mapped = comps
    .filter((c) => (c.findingCount ?? 0) > 0)
    .map((c) => {
      const componentName =
        (c.exportName?.trim() ||
          normalizePath(c.filePath).split("/").pop() ||
          "Component") ?? "Component";
      const isCrossCutting = crossCuttingPaths.has(normalizePath(c.filePath));
      const impact = computeImpactLevel({
        highestSeverity: c.highestSeverity,
        lineCount: c.lineCount,
        findingCount: c.findingCount,
      });
      const effort = computeEffortLevel({
        lineCount: c.lineCount,
        dependencyCount: c.importCount,
      });
      const phase = computePhase({ impact, effort, isCrossCutting });
      const roiLabel = computeRoiLabel({ phase, isCrossCutting, impact, effort });

      const priorityScore =
        severityWeight(c.highestSeverity) +
        (c.findingCount ?? 0) * 3 +
        (c.importCount ?? 0) * 0.5 +
        (c.lineCount ?? 0) * 0.02;

      const refactorSteps: string[] = [];
      if (c.highestSeverity === "critical" || c.highestSeverity === "high") {
        refactorSteps.push("Address top findings and reduce high-risk surface area.");
      }
      if (c.lineCount > 400) refactorSteps.push("Split into smaller focused components/hooks.");
      if (c.importCount > 15) refactorSteps.push("Introduce a facade module/hook to reduce dependencies.");
      if (refactorSteps.length === 0) refactorSteps.push("Fix the highest-impact finding first.");

      return {
        componentName,
        filePath: c.filePath,
        shortPath: shortPathForDisplay(c.filePath, result.workspacePath),
        lineCount: c.lineCount,
        dependencyCount: c.importCount,
        findingCount: c.findingCount,
        highestSeverity: c.highestSeverity,
        impact,
        effort,
        phase,
        roiLabel,
        whyInThisPhase: whyInThisPhase(phase, roiLabel),
        whyPrioritized: `Severity ${c.highestSeverity || "none"}, ${c.findingCount} findings, ${c.lineCount} LOC, ${c.importCount} imports`,
        refactorSteps,
        _priorityScore: priorityScore,
      } as TopRefactorTarget & { _priorityScore: number };
    });

  return mapped
    .sort((a, b) => compareNum(a.phase, b.phase) || compareNum(b._priorityScore, a._priorityScore))
    .slice(0, 10)
    .map(({ _priorityScore: _ps, ...rest }) => rest);
}

export function buildPlannerData(args: {
  result: ScanResult;
  patternData: PatternData;
}): PlannerData {
  const topTargets = buildTopRefactorTargets(args.result);
  const quickWins = buildQuickWinCatalog(args.result);
  const extractions = buildExtractionOpportunities({ result: args.result, patternData: args.patternData });
  const phaseFacts = computePlannerPhaseFacts(topTargets, quickWins, extractions);
  const roiHints = computePlannerRoiHints(topTargets, quickWins, extractions);
  const firstSteps = computeFirstThreeSteps(topTargets, quickWins, extractions);
  const summaryStrings = computePlanningSummaryStrings(topTargets, quickWins, extractions, roiHints);
  return {
    topTargets,
    quickWins,
    extractions,
    phaseFacts,
    roiHints,
    firstSteps,
    summaryStrings,
  };
}

