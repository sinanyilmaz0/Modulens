import type { ScanResult } from "../../core/scan-result";
import type {
  ComponentDetailEntry,
  PatternData,
  PatternEntry,
  PatternDrawerComponent,
  PatternMeta,
} from "./html-report-presenter";
import { normalizePath } from "./html-report-presenter";
import { getRuleById } from "../../rules/rule-registry";

type PatternKey =
  | "TEMPLATE_HEAVY_COMPONENT"
  | "GOD_COMPONENT"
  | "CLEANUP_RISK_COMPONENT"
  | "ORCHESTRATION_HEAVY_COMPONENT"
  | "LIFECYCLE_RISKY_COMPONENT";

const PATTERN_KEYS: readonly PatternKey[] = [
  "TEMPLATE_HEAVY_COMPONENT",
  "GOD_COMPONENT",
  "CLEANUP_RISK_COMPONENT",
  "ORCHESTRATION_HEAVY_COMPONENT",
  "LIFECYCLE_RISKY_COMPONENT",
] as const;

const PATTERN_TITLES: Record<PatternKey, string> = {
  TEMPLATE_HEAVY_COMPONENT: "Template/Render Heavy Components",
  GOD_COMPONENT: "God Components",
  CLEANUP_RISK_COMPONENT: "Cleanup Risk Components",
  ORCHESTRATION_HEAVY_COMPONENT: "Orchestration Heavy Components",
  LIFECYCLE_RISKY_COMPONENT: "Lifecycle Risky Components",
};

const PATTERN_EXPLANATIONS: Record<
  PatternKey,
  { meaning: string; whyItMatters: string; refactorStrategy: string; firstAction: string }
> = {
  TEMPLATE_HEAVY_COMPONENT: {
    meaning:
      "Components with a large render surface (big JSX trees, deep branching, repeated UI fragments) that concentrate too much UI structure in one file.",
    whyItMatters:
      "Render-heavy modules tend to grow brittle: changes become risky, repeated UI patterns spread, and performance issues can hide in deep trees.",
    refactorStrategy:
      "Extract cohesive UI sections into subcomponents, introduce reusable UI building blocks, and reduce deep conditional branching by naming UI states.",
    firstAction: "Extract the top repeated/complex UI section into a subcomponent.",
  },
  GOD_COMPONENT: {
    meaning:
      "Components that accumulate many responsibilities (handlers, state, effects, and rendering) and become a single point of change risk.",
    whyItMatters:
      "God components are hard to test and evolve. They hide coupling between features and make refactors expensive and error-prone.",
    refactorStrategy:
      "Split responsibilities: extract custom hooks for logic/state, move orchestration into a facade module, and keep the component focused on composition.",
    firstAction: "Split one responsibility into a custom hook or a child component.",
  },
  CLEANUP_RISK_COMPONENT: {
    meaning:
      "Components with effect patterns that suggest missing cleanup for timers, listeners, or subscriptions (leak risk).",
    whyItMatters:
      "Missing cleanup causes memory leaks, state updates after unmount, and flaky behavior during navigation or rapid re-renders.",
    refactorStrategy:
      "Make resource ownership explicit: store IDs/handlers, return cleanup from effects, and prefer AbortController/subscription disposers where applicable.",
    firstAction: "Add/verify cleanup for the highest-impact timer/listener effect.",
  },
  ORCHESTRATION_HEAVY_COMPONENT: {
    meaning:
      "Components acting as orchestration hubs with high imports and mixed data/UI responsibilities (boundary smell).",
    whyItMatters:
      "Orchestration hubs are fragile as dependencies evolve. They increase surface area and blur boundaries, making changes cascade across modules.",
    refactorStrategy:
      "Introduce facades and domain hooks/services, reduce direct imports, and separate orchestration from presentation (container + presentational).",
    firstAction: "Create a facade hook/module and move one dependency cluster behind it.",
  },
  LIFECYCLE_RISKY_COMPONENT: {
    meaning:
      "Components with risky lifecycle/effect usage that can cause repeated side-effects or unpredictable behavior (dependency issues, async effect misuse).",
    whyItMatters:
      "Lifecycle issues often become production-only bugs: repeated requests, stale closures, and subtle re-render cascades.",
    refactorStrategy:
      "Fix effect dependency correctness, avoid async effect callbacks, consolidate orchestration into custom hooks, and reduce effect-driven state sync.",
    firstAction: "Fix one effect’s dependencies or refactor async effect callback to a safe pattern.",
  },
};

const RULES_BY_PATTERN: Record<PatternKey, readonly string[]> = {
  TEMPLATE_HEAVY_COMPONENT: ["high-jsx-size", "expensive-render-branching", "large-list-render-without-key"],
  GOD_COMPONENT: ["component-size", "too-many-handlers", "hook-density", "multiple-useEffect"],
  ORCHESTRATION_HEAVY_COMPONENT: [
    "dependency-fan-in",
    "multiple-data-clients",
    "mixed-orchestration-and-ui",
    "navigation-and-data-loading-coupled",
    "deep-relative-imports",
  ],
  CLEANUP_RISK_COMPONENT: [
    "timer-in-effect-without-cleanup",
    "listener-in-effect-without-cleanup",
    "effect-missing-cleanup-suspected",
  ],
  LIFECYCLE_RISKY_COMPONENT: ["effect-without-deps", "async-effect", "multiple-useEffect", "state-in-effect-loop-risk"],
};

function escapeHtml(raw: string): string {
  return (raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function severityRank(highest: string | null | undefined): number {
  const h = (highest ?? "").toLowerCase();
  if (h === "critical") return 4;
  if (h === "high") return 3;
  if (h === "warning") return 2;
  if (h === "info") return 1;
  return 0;
}

function chooseMostAffectedArea(paths: string[]): string | undefined {
  const counts = new Map<string, number>();
  for (const p of paths) {
    const norm = normalizePath(p);
    const segs = norm.split("/").filter(Boolean);
    const area = segs.slice(0, 2).join("/") || segs[0] || "";
    if (!area) continue;
    counts.set(area, (counts.get(area) ?? 0) + 1);
  }
  let best: string | undefined;
  let bestCount = 0;
  for (const [k, v] of counts.entries()) {
    if (v > bestCount) {
      best = k;
      bestCount = v;
    }
  }
  return best;
}

function renderPatternDrawer(args: {
  pattern: PatternEntry;
  explanation: { meaning: string; whyItMatters: string; refactorStrategy: string; firstAction: string };
}): string {
  const { pattern, explanation } = args;
  const meta = pattern.meta;
  const count = meta?.count ?? 0;
  const impact = meta?.impactLevel ?? "low";
  const area = meta?.mostAffectedAreaForPattern;
  const action = meta?.firstAction ?? explanation.firstAction;

  const relatedRules = (pattern.relatedRuleIds ?? [])
    .map((rid) => {
      const r = getRuleById(rid);
      const title = r?.title ?? rid;
      return `<span class="badge info" data-rule-id="${escapeHtml(rid)}" role="button" tabindex="0">${escapeHtml(title)}</span>`;
    })
    .join(" ");

  const comps = (pattern.components ?? [])
    .slice(0, 50)
    .map((c) => {
      const name = c.exportName?.trim() || c.fileName?.trim() || (c.filePath ? c.filePath.split("/").pop() : "") || "Component";
      const sev = (c.highestSeverity ?? "none").toString().toLowerCase();
      const countText = typeof c.findingCount === "number" ? `${c.findingCount} findings` : "";
      return `<div class="pattern-component-row" role="button" tabindex="0" data-file-path="${escapeHtml(c.filePath)}">
        <div class="pattern-component-name">${escapeHtml(name)}</div>
        <div class="pattern-component-meta text-muted">${escapeHtml(c.filePath)}${countText ? ` · ${escapeHtml(countText)}` : ""}</div>
        <div class="pattern-component-badge"><span class="badge ${escapeHtml(sev)}">${escapeHtml(sev === "none" ? "low" : sev)}</span></div>
      </div>`;
    })
    .join("");

  return `
    <div class="pattern-drawer">
      <div class="pattern-drawer-head">
        <div class="pattern-drawer-meta">
          <span class="badge ${escapeHtml(impact)}">${escapeHtml(impact.toUpperCase())} impact</span>
          <span class="text-muted">${count} components</span>
          ${area ? `<span class="text-muted">· Most in ${escapeHtml(area)}</span>` : ""}
        </div>
      </div>

      <div class="detail-section">
        <h4 class="detail-section-title">Meaning</h4>
        <div class="text-muted">${escapeHtml(explanation.meaning)}</div>
      </div>
      <div class="detail-section">
        <h4 class="detail-section-title">Why it matters</h4>
        <div class="text-muted">${escapeHtml(explanation.whyItMatters)}</div>
      </div>
      <div class="detail-section">
        <h4 class="detail-section-title">Refactor strategy</h4>
        <div>${escapeHtml(explanation.refactorStrategy)}</div>
      </div>
      <div class="detail-section">
        <h4 class="detail-section-title">First action</h4>
        <div>${escapeHtml(action)}</div>
      </div>

      ${
        relatedRules
          ? `<div class="detail-section">
        <h4 class="detail-section-title">Related rules</h4>
        <div class="badges">${relatedRules}</div>
      </div>`
          : ""
      }

      <div class="detail-section">
        <h4 class="detail-section-title">Affected components</h4>
        ${comps || `<div class="empty-state empty-state-contextual">No components were mapped to this pattern.</div>`}
        <div class="detail-actions" style="margin-top:12px;">
          <a href="#components" class="overview-compare-cta-btn" data-nav="components" data-pattern-filter="${escapeHtml(pattern.key)}">Open Components (filtered)</a>
        </div>
      </div>
    </div>
  `;
}

function buildDrawerComponents(args: {
  filePaths: readonly string[];
  componentDetailsMap: Readonly<Record<string, ComponentDetailEntry>>;
  result: ScanResult;
}): PatternDrawerComponent[] {
  const { filePaths, componentDetailsMap, result } = args;
  const byPath = new Map<string, PatternDrawerComponent>();
  for (const p of filePaths) {
    const key = normalizePath(p);
    const detail = componentDetailsMap[key];
    const summary = (result.components ?? []).find((c) => normalizePath(c.filePath) === key);
    if (!key) continue;
    byPath.set(key, {
      filePath: detail?.filePath ?? p,
      fileName: detail?.fileName,
      exportName: detail?.exportName,
      highestSeverity: detail?.highestSeverity ?? summary?.highestSeverity,
      findingCount: detail?.findingCount ?? summary?.findingCount,
      lineCount: detail?.lineCount ?? summary?.lineCount,
      importCount: detail?.importCount ?? summary?.importCount,
      triggeredRuleIds: summary ? Array.from(new Set((summary.findings ?? []).map((f) => f.ruleId))).sort() : undefined,
    });
  }
  return Array.from(byPath.values()).sort((a, b) => {
    const sr = severityRank(b.highestSeverity) - severityRank(a.highestSeverity);
    if (sr !== 0) return sr;
    return (b.findingCount ?? 0) - (a.findingCount ?? 0) || (b.lineCount ?? 0) - (a.lineCount ?? 0);
  });
}

export function buildPatternData(args: {
  result: ScanResult;
  componentDetailsMap: Readonly<Record<string, ComponentDetailEntry>>;
}): PatternData {
  const { result, componentDetailsMap } = args;
  const totalComponents = result.workspaceSummary?.componentCount ?? (result.components?.length ?? 0);
  const patterns: Record<string, PatternEntry> = {};

  for (const key of PATTERN_KEYS) {
    const ruleIds = RULES_BY_PATTERN[key] ?? [];
    const affected = new Set<string>();
    for (const c of result.components ?? []) {
      if (!c.findings || c.findings.length === 0) continue;
      const hit = c.findings.some((f) => ruleIds.includes(f.ruleId));
      if (hit) affected.add(c.filePath);
    }
    const affectedPaths = Array.from(affected);
    const count = affectedPaths.length;
    if (count === 0) continue;

    const pct = totalComponents > 0 ? (count / totalComponents) * 100 : 0;
    const impactLevel: PatternMeta["impactLevel"] = pct <= 5 ? "low" : pct <= 15 ? "medium" : "high";
    const mostAffectedAreaForPattern = chooseMostAffectedArea(affectedPaths);
    const expl = PATTERN_EXPLANATIONS[key];
    const firstAction = expl.firstAction;

    const components = buildDrawerComponents({ filePaths: affectedPaths, componentDetailsMap, result });
    const relatedRuleIds = ruleIds.filter((rid) => !!getRuleById(rid));

    const entryBase: PatternEntry = {
      key,
      name: PATTERN_TITLES[key],
      drawerHtml: "",
      meta: { impactLevel, count, mostAffectedAreaForPattern, firstAction },
      components,
      relatedRuleIds,
    };
    const drawerHtml = renderPatternDrawer({ pattern: entryBase, explanation: expl });

    patterns[key] = {
      ...entryBase,
      drawerHtml,
    };
  }

  return {
    patterns,
    meta: { totalPatterns: Object.keys(patterns).length },
  };
}

