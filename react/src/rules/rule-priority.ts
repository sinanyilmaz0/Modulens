import type { RuleImpactCategory, RuleMetadata } from "./rule-registry";

const IMPACT_CATEGORY_WEIGHT: Record<RuleImpactCategory, number> = {
  behavior_leak_risk: 4,
  cross_cutting_maintainability: 3,
  local_maintainability: 2,
  informational: 1,
};

const SEVERITY_WEIGHT: Record<string, number> = {
  critical: 4,
  high: 3,
  warning: 2,
  info: 1,
};

export interface EnrichedRule {
  rule: RuleMetadata;
  violationCount: number;
  affectedComponentCount: number;
  priorityScore: number;
}

export function computeRulePriorityScore(
  rule: RuleMetadata,
  violationCount: number,
  affectedComponentCount: number,
  totalComponents: number
): number {
  const severityScore = SEVERITY_WEIGHT[rule.severity] ?? 1;
  const impactScore = IMPACT_CATEGORY_WEIGHT[rule.impactCategory] ?? 1;
  const actionPriorityInverse = Math.max(1, 6 - (rule.actionPriority ?? 5));
  const breadth =
    totalComponents > 0 ? Math.min(3, (affectedComponentCount / totalComponents) * 3) : 0;
  const raw =
    severityScore * 2 +
    impactScore * 2 +
    actionPriorityInverse +
    breadth +
    (violationCount > 0 ? 1 : 0);
  return Math.round(raw * 10);
}

export function enrichRulesWithWorkspaceData(args: {
  rules: RuleMetadata[];
  ruleViolationCounts: Record<string, number>;
  ruleToAffectedComponents: Record<string, string[]>;
  totalComponents: number;
}): EnrichedRule[] {
  const { rules, ruleViolationCounts, ruleToAffectedComponents, totalComponents } = args;
  return rules.map((r) => {
    const violationCount = ruleViolationCounts[r.id] ?? 0;
    const affectedComponentCount = (ruleToAffectedComponents[r.id] ?? []).length;
    const priorityScore = computeRulePriorityScore(
      r,
      violationCount,
      affectedComponentCount,
      totalComponents
    );
    return { rule: r, violationCount, affectedComponentCount, priorityScore };
  });
}

export function getTopActionableRules(enriched: EnrichedRule[], topN: number): EnrichedRule[] {
  return [...enriched]
    .filter((e) => (e.violationCount ?? 0) > 0)
    .sort((a, b) => (b.priorityScore ?? 0) - (a.priorityScore ?? 0))
    .slice(0, topN);
}

