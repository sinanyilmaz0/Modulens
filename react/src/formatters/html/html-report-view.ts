import type { AnalysisSnapshot } from "../../core/analysis-snapshot";
import type { SnapshotSummary } from "../../report/snapshot-history";
import type { SnapshotComparison } from "../../report/snapshot-compare-precompute";
import { REPORT_STYLES } from "../../report/html/styles";
import { REPORT_CLIENT_SCRIPT_LITE } from "./report-client-script-lite";
import { RULES_REGISTRY, getRulesByCategory } from "../../rules/rule-registry";
import type { StructureConcern, StructureAnalysisResult } from "../../core/structure-models";
import {
  enrichRulesWithWorkspaceData,
  getTopActionableRules,
} from "../../rules/rule-priority";
import { getTranslations } from "../../report/html/i18n/translations";
import { buildPlannerData } from "../../report/html/planner-data-builder";

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function safeJsonForInlineScript(value: unknown): string {
  // Protect against:
  // - closing script tag injection
  // - JS parser errors caused by Unicode line/paragraph separators (U+2028/U+2029)
  return JSON.stringify(value)
    .replace(/<\/script>/gi, "<\\/script>")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function renderStructureConcernCard(
  concern: StructureConcern,
  t: ReturnType<typeof getTranslations>,
  isMostCommon = false
): string {
  const s = (t as { structure?: Record<string, string | undefined> }).structure ?? {};
  const impact = concern.impact ?? "medium";
  const conf = concern.confidence ?? "medium";
  const affectedCount = concern.affectedCount ?? 0;
  const topAreas = (concern.affectedAreasWithCounts ?? [])
    .slice(0, 3)
    .map((a) => a.area)
    .filter(Boolean);
  const areasDataAttr = topAreas.join(" ");
  const areasChips = topAreas
    .map((a) => `<span class="diagnosis-chip">${escapeHtml(a)}</span>`)
    .join("");

  const mostCommonBadge = isMostCommon
    ? `<span class="badge info" title="${escapeHtml(s.mostCommonHint ?? "Most common concern type in this workspace")}">${escapeHtml(s.mostCommon ?? "Most common")}</span>`
    : "";

  const viewLabel = s.viewDetail ?? "View details";
  const inspectLabel = s.inspectComponents ?? "Inspect components";
  const planLabel = s.openPlanner ?? "Open planner";

  return `
    <div class="structure-concern-card card ${isMostCommon ? "structure-card-most-common" : ""}"
      data-concern-type="${escapeHtml(concern.concernType)}"
      data-confidence="${escapeHtml(conf)}"
      data-impact="${escapeHtml(impact)}"
      data-affected-count="${affectedCount}"
      data-areas="${escapeHtml(areasDataAttr)}">
      <div class="card-head">
        <div class="card-title-wrap">
          <h3 class="card-title">${escapeHtml(concern.concernType)}</h3>
          <div class="badges">
            ${mostCommonBadge}
            <span class="badge ${escapeHtml(conf)}">${escapeHtml(conf)}</span>
            <span class="badge ${escapeHtml(impact)}">${escapeHtml(impact)}</span>
          </div>
        </div>
        <div class="card-meta text-muted">
          <span>${affectedCount} files</span>
        </div>
      </div>
      <div class="card-body">
        <p class="drawer-diagnosis-line drawer-diagnosis-one-liner">${escapeHtml(concern.explanation ?? "")}</p>
        ${
          areasChips
            ? `<div class="diagnosis-concerns-chips" aria-label="${escapeHtml(s.areas ?? "Areas")}">${areasChips}</div>`
            : ""
        }
        <div class="drawer-next-actions">
          <button type="button" class="btn-primary structure-btn-view" data-concern-type="${escapeHtml(concern.concernType)}">${escapeHtml(viewLabel)}</button>
          <a href="#components" class="btn-secondary planner-nav-link" data-nav="components" data-structure-concern="${escapeHtml(concern.concernType)}">${escapeHtml(inspectLabel)}</a>
          <a href="#planner" class="btn-secondary planner-nav-link" data-nav="planner" data-planner-section="extraction-opportunities" data-structure-concern="${escapeHtml(concern.concernType)}">${escapeHtml(planLabel)}</a>
        </div>
      </div>
    </div>
  `;
}

function renderStructurePage(
  concerns: StructureAnalysisResult | undefined,
  t: ReturnType<typeof getTranslations>
): string {
  const s = (t as { structure?: Record<string, string | undefined> }).structure ?? {};

  if (!concerns || !concerns.concerns || concerns.concerns.length === 0) {
    return `
      <div class="structure-page">
        <div class="overview-section">
          <h2 class="page-section-title section-title-caps">${escapeHtml(s.sectionTitle ?? "Structural Concerns")}</h2>
          <p class="section-helper text-muted">${escapeHtml(s.sectionHelper ?? "Workspace-level structure concerns and boundary signals.")}</p>
        </div>
        <div class="overview-section">
          <div class="empty-state empty-state-contextual">${escapeHtml(s.empty ?? "No structure concerns detected.")}</div>
        </div>
      </div>
    `;
  }

  const total = concerns.totalConcerns ?? 0;
  const categories = concerns.categoryCount ?? concerns.concerns.length;
  const hiConf = concerns.highConfidenceCount ?? 0;
  const mostCommonType = concerns.mostCommonType ?? "";
  const mostAffectedArea = concerns.mostAffectedArea ?? "";
  const insight = concerns.insightSentence ?? "";

  const mostCommonKey = concerns.mostCommonType ?? concerns.primaryStructuralSmell;

  const cards = concerns.concerns
    .map((c) => renderStructureConcernCard(c, t, !!mostCommonKey && c.concernType === mostCommonKey))
    .join("");

  return `
    <div class="structure-page">
      <div class="structure-page-header">
        <h2 class="page-section-title section-title-caps">${escapeHtml(s.sectionTitle ?? "Structural Concerns")}</h2>
        <p class="section-helper text-muted">${escapeHtml(s.sectionHelper ?? "Workspace-level structure concerns and boundary signals.")}</p>
      </div>
      <div class="diagnosis-summary">
        <div class="diagnosis-stat-grid">
          <div class="diagnosis-stat"><div class="diagnosis-stat-label">${escapeHtml(s.totalConcerns ?? "Total concerns")}</div><div class="diagnosis-stat-value">${total}</div></div>
          <div class="diagnosis-stat"><div class="diagnosis-stat-label">${escapeHtml(s.categories ?? "Categories")}</div><div class="diagnosis-stat-value">${categories}</div></div>
          <div class="diagnosis-stat"><div class="diagnosis-stat-label">${escapeHtml(s.highConfidence ?? "High confidence")}</div><div class="diagnosis-stat-value">${hiConf}</div></div>
          <div class="diagnosis-stat"><div class="diagnosis-stat-label">${escapeHtml(s.mostCommonType ?? "Most common")}</div><div class="diagnosis-stat-value">${escapeHtml(mostCommonType || "—")}</div></div>
          <div class="diagnosis-stat"><div class="diagnosis-stat-label">${escapeHtml(s.mostAffectedArea ?? "Most affected area")}</div><div class="diagnosis-stat-value">${escapeHtml(mostAffectedArea || "—")}</div></div>
        </div>
      </div>
      ${insight ? `<div class="patterns-workspace-context">${escapeHtml(insight)}</div>` : ""}
      <div class="structure-toolbar">
        <label class="components-sort-label">${escapeHtml(s.sortBy ?? "Sort by")}:
          <select id="structure-sort" class="structure-select">
            <option value="impact">${escapeHtml(s.sortImpact ?? "Impact")}</option>
            <option value="confidence">${escapeHtml(s.sortConfidence ?? "Confidence")}</option>
            <option value="affected">${escapeHtml(s.sortAffected ?? "Affected files")}</option>
            <option value="type">${escapeHtml(s.sortType ?? "Type")}</option>
          </select>
        </label>
        <label>${escapeHtml(s.filterConfidence ?? "Confidence")}:
          <select id="structure-filter-confidence" class="structure-select">
            <option value="">${escapeHtml(s.filterAll ?? "All")}</option>
            <option value="high">${escapeHtml(s.confHigh ?? "High")}</option>
            <option value="medium">${escapeHtml(s.confMedium ?? "Medium")}</option>
            <option value="low">${escapeHtml(s.confLow ?? "Low")}</option>
          </select>
        </label>
        <label>${escapeHtml(s.filterImpact ?? "Impact")}:
          <select id="structure-filter-impact" class="structure-select">
            <option value="">${escapeHtml(s.filterAll ?? "All")}</option>
            <option value="high">${escapeHtml(s.impactHigh ?? "High")}</option>
            <option value="medium">${escapeHtml(s.impactMedium ?? "Medium")}</option>
            <option value="low">${escapeHtml(s.impactLow ?? "Low")}</option>
          </select>
        </label>
      </div>
      <div class="card-list rules-card-list" id="structure-concerns-list">${cards}</div>
    </div>
  `;
}

function renderRuleCard(args: {
  id: string;
  title: string;
  category: string;
  severity: string;
  triggered: boolean;
  violationCount: number;
  affectedCount: number;
  priorityScore: number;
}): string {
  const {
    id,
    title,
    category,
    severity,
    triggered,
    violationCount,
    affectedCount,
    priorityScore,
  } = args;
  return `
    <div class="rule-card-compact card rule-card-${triggered ? "triggered" : "not-triggered"}"
      role="button" tabindex="0"
      data-rule-id="${escapeHtml(id)}"
      data-category="${escapeHtml(category)}"
      data-severity="${escapeHtml(severity)}"
      data-triggered="${triggered}"
      data-affected-count="${affectedCount}"
      data-violation-count="${violationCount}"
      data-priority-score="${priorityScore}">
      <div class="rule-card-head">
        <div class="rule-card-title">${escapeHtml(title)}</div>
        <span class="badge ${escapeHtml(severity)}">${escapeHtml(severity)}</span>
      </div>
      <div class="rule-card-meta text-muted">
        <span>${escapeHtml(category)}</span>
        <span>·</span>
        <span>${violationCount} hits</span>
        <span>·</span>
        <span>${affectedCount} components</span>
      </div>
    </div>
  `;
}

function canonicalSeverityFromReactHighest(
  highest: string | null | undefined
): { canonical: "CRITICAL" | "HIGH" | "WARNING" | "LOW"; className: "critical" | "high" | "warning" | "low" } {
  const h = (highest ?? "").toLowerCase();
  if (h === "critical") return { canonical: "CRITICAL", className: "critical" };
  if (h === "high") return { canonical: "HIGH", className: "high" };
  if (h === "warning") return { canonical: "WARNING", className: "warning" };
  return { canonical: "LOW", className: "low" };
}

function renderPlannerPage(args: {
  snapshot: AnalysisSnapshot;
  t: ReturnType<typeof getTranslations>;
}): string {
  const { snapshot, t } = args;
  const plannerT = (t as { planner?: Record<string, string | undefined> }).planner ?? {};
  const title = plannerT.title ?? "Planner";
  const helper = plannerT.helper ?? "Prioritized refactor plan and quick wins.";
  const topTargetsTitle = plannerT.topTargetsTitle ?? "Top refactor targets";
  const topTargetsHelper = plannerT.topTargetsHelper ?? "High-impact components to refactor first.";
  const quickWinsTitle = plannerT.quickWinsTitle ?? "Quick wins";
  const quickWinsHelper = plannerT.quickWinsHelper ?? "Low-effort, high impact fixes you can do safely.";
  const extractionsTitle = plannerT.extractionsTitle ?? "Extraction opportunities";
  const extractionsHelper = plannerT.extractionsHelper ?? "Extract once and fix multiple components at the same time.";
  const openComponents = plannerT.openComponentsFiltered ?? "Open Components (filtered)";
  const copyPathLabel = plannerT.copyPath ?? "Copy path";
  const copyStepsLabel = plannerT.copySteps ?? "Copy steps";
  const showMoreLabel = plannerT.showMore ?? "Show more";

  const data = buildPlannerData({
    result: snapshot.result,
    patternData: snapshot.patternData,
  });

  const topTargets = data.topTargets ?? [];
  const quickWins = data.quickWins ?? [];
  const extractions = data.extractions ?? [];

  const topCount = topTargets.length;
  const quickWinCount = quickWins.length;
  const extractionCount = extractions.length;
  const phaseChip =
    data.phaseFacts?.suggestedPhase != null
      ? `<span class="planner-chip planner-chip-phase planner-chip-phase-${data.phaseFacts.suggestedPhase}">Phase ${data.phaseFacts.suggestedPhase}</span>`
      : "";
  const roiLabel = data.roiHints?.bestImmediateStartLabel
    ? `<span class="planner-chip planner-chip-roi">${escapeHtml(data.roiHints.bestImmediateStartLabel)}</span>`
    : "";

  const firstStepsHtml = (data.firstSteps ?? [])
    .map((s) => `<li>${escapeHtml(s.actionableCopy ?? s.label)}</li>`)
    .join("");

  const planningSummaryHtml = `
    <section class="planner-planning-summary">
      <div class="planner-summary-kpi">
        <div class="planner-summary-kpi-item"><div class="planner-summary-count">${topCount}</div><div class="planner-summary-label">${escapeHtml(plannerT.planningSummaryTopTargets ?? "Top targets")}</div></div>
        <div class="planner-summary-kpi-item"><div class="planner-summary-count">${quickWinCount}</div><div class="planner-summary-label">${escapeHtml(plannerT.planningSummaryQuickWins ?? "Quick wins")}</div></div>
        <div class="planner-summary-kpi-item"><div class="planner-summary-count">${extractionCount}</div><div class="planner-summary-label">${escapeHtml(plannerT.planningSummaryExtractionGroups ?? "Extraction groups")}</div></div>
      </div>
      <div class="planner-summary-insight">
        <div class="planner-summary-insight-row">
          <span class="planner-summary-label-inline">${escapeHtml(plannerT.planningSummaryBestStartingPoint ?? "Best starting point")}</span>
          <span class="planner-summary-oneliner">${escapeHtml(data.summaryStrings.bestStartingPoint)}</span>
        </div>
        <div class="planner-summary-insight-row">
          <span class="planner-summary-label-inline">${escapeHtml(plannerT.planningSummaryWhyStartHere ?? "Why start here")}</span>
          <span class="planner-summary-what-next">${escapeHtml(data.summaryStrings.whyStartHere)}</span>
        </div>
        ${
          data.summaryStrings.whatUnlocksLater
            ? `<div class="planner-summary-insight-row"><span class="planner-summary-label-inline">${escapeHtml(plannerT.planningSummaryWhatUnlocksLater ?? "What it unlocks")}</span><span class="planner-summary-what-next">${escapeHtml(data.summaryStrings.whatUnlocksLater)}</span></div>`
            : ""
        }
        ${
          data.summaryStrings.crossCuttingNote
            ? `<div class="planner-summary-cross-cutting">${escapeHtml(data.summaryStrings.crossCuttingNote)}</div>`
            : ""
        }
      </div>
      <div class="planner-summary-phase">
        ${phaseChip}
        ${roiLabel}
      </div>
      ${
        firstStepsHtml
          ? `<div class="planner-summary-first-steps"><div class="planner-summary-label-inline">${escapeHtml(plannerT.planningSummaryFirstStepsTitle ?? "First 3 steps")}</div><ul class="planner-first-steps-list">${firstStepsHtml}</ul></div>`
          : ""
      }
    </section>
  `;

  const topTargetsCards = topTargets
    .map((tgt, idx) => {
      const hiddenClass = idx >= 6 ? "planner-target-hidden" : "";
      const steps = (tgt.refactorSteps ?? []).slice(0, 4);
      const stepsJson = JSON.stringify(steps);
      const stepsHtml =
        steps.length > 0
          ? `<div class="refactor-target-steps">
            <div class="refactor-target-ranking">${escapeHtml(tgt.whyInThisPhase)}</div>
            <ul>${steps.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ul>
          </div>`
          : "";
      return `
        <div class="card top-refactor-target-card ${hiddenClass}" data-file-path="${escapeHtml(tgt.filePath)}">
          <div class="refactor-target-header">
            <h3 class="card-title">${escapeHtml(tgt.componentName)}</h3>
            <div class="refactor-target-meta-compact compact-meta-row">
              <span class="impact-badge">${escapeHtml(tgt.impact)}</span>
              <span class="effort-badge">${escapeHtml(tgt.effort)}</span>
              <span class="planner-chip planner-chip-phase planner-chip-phase-${tgt.phase}">Phase ${tgt.phase}</span>
              <span class="planner-chip planner-chip-roi">${escapeHtml(tgt.roiLabel)}</span>
            </div>
            <div class="refactor-target-path-wrap">
              <span class="refactor-target-path" title="${escapeHtml(tgt.filePath)}">${escapeHtml(tgt.shortPath)}</span>
              <button type="button" class="planner-btn-utility refactor-target-path-copy" data-copy-path="${escapeHtml(tgt.filePath)}">${escapeHtml(copyPathLabel)}</button>
            </div>
          </div>
          <div class="refactor-target-why-now">${escapeHtml(tgt.whyPrioritized)}</div>
          ${stepsHtml}
          <div class="refactor-target-actions">
            <a href="#components" class="planner-btn-primary planner-nav-link" data-nav="components" data-search="${escapeHtml(tgt.componentName)}">${escapeHtml(openComponents)}</a>
            <button type="button" class="planner-btn-secondary copy-refactor-steps-btn" data-copy-steps="${escapeHtml(stepsJson)}">${escapeHtml(copyStepsLabel)}</button>
            <a href="#planner" class="planner-btn-tertiary planner-nav-link" data-nav="planner" data-planner-section="extraction-opportunities">${escapeHtml(plannerT.jumpToExtractions ?? "Jump to extractions")}</a>
          </div>
        </div>
      `;
    })
    .join("");

  const showMoreBtn =
    topTargets.length > 6
      ? `<button type="button" class="planner-show-more-btn" data-planner-show-more>${escapeHtml(showMoreLabel)}</button>`
      : "";

  const topTargetsSection = `
    <section class="overview-section" id="top-refactor-targets">
      <h2 class="planner-bucket-title">${escapeHtml(topTargetsTitle)}</h2>
      ${topTargetsHelper ? `<p class="section-helper text-muted">${escapeHtml(topTargetsHelper)}</p>` : ""}
      <div class="planner-targets-list planner-bucket-cards">${topTargetsCards || `<p class="planner-bucket-empty">${escapeHtml(plannerT.emptyTopTargets ?? "No refactor targets detected.")}</p>`}</div>
      ${showMoreBtn}
    </section>
  `;

  const extractionCards = extractions
    .map((e) => {
      const recommended = (e.recommendedExtractions ?? []).slice(0, 4);
      return `
        <div class="card extraction-opportunity-card">
          <div class="extraction-card-header">
            <h3 class="card-title">${escapeHtml(e.patternName)}</h3>
            <span class="extraction-count-badge">${e.componentCount} components</span>
          </div>
          <div class="extraction-why">${escapeHtml(e.whyThisMatters)}</div>
          <div class="extraction-recommended">
            <div class="extraction-meta">${escapeHtml(plannerT.recommendedExtractions ?? "Recommended extractions")}</div>
            <ul>${recommended.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul>
          </div>
          <div class="action-footer-hierarchy">
            <div class="action-footer-primary">
              <a href="#components" class="planner-btn-primary planner-nav-link" data-nav="components" data-search="${escapeHtml(e.patternName)}">${escapeHtml(openComponents)}</a>
            </div>
            <div class="action-footer-tertiary">
              <span class="planner-chip planner-chip-phase planner-chip-phase-${e.phase}">Phase ${e.phase}</span>
              <span class="planner-chip planner-chip-cross-cutting">${escapeHtml(e.expectedBenefit)}</span>
            </div>
          </div>
        </div>
      `;
    })
    .join("");

  const extractionsSection = `
    <section class="overview-section" id="extraction-opportunities">
      <h2 class="planner-bucket-title">${escapeHtml(extractionsTitle)}</h2>
      ${extractionsHelper ? `<p class="section-helper text-muted">${escapeHtml(extractionsHelper)}</p>` : ""}
      <div class="planner-bucket-cards">${extractionCards || `<p class="planner-bucket-empty">${escapeHtml(plannerT.emptyExtractions ?? "No extraction opportunities detected.")}</p>`}</div>
    </section>
  `;

  const quickWinCards = quickWins
    .map((q, idx) => {
      const emphasized = idx === 0 ? "quick-win-card-emphasized" : "";
      return `
        <div class="card quick-win-catalog-card ${emphasized}">
          <div class="quick-win-card-header">
            <h3 class="card-title">${escapeHtml(q.issueName)}</h3>
            <span class="quick-win-count-badge">${q.affectedCount} affected</span>
          </div>
          <div class="quick-win-explanation">${escapeHtml(q.explanation)}</div>
          <div class="quick-win-fix">${escapeHtml(q.suggestedFix)}</div>
          <div class="quick-win-rationale">${escapeHtml(q.quickWinRationale)}</div>
          <a href="#components" class="planner-btn-primary planner-nav-link quick-win-cta" data-nav="components" data-search="${escapeHtml(q.issueName)}">${escapeHtml(openComponents)}</a>
        </div>
      `;
    })
    .join("");

  const quickWinsSection = `
    <section class="overview-section" id="quick-wins">
      <h2 class="planner-bucket-title">${escapeHtml(quickWinsTitle)}</h2>
      ${quickWinsHelper ? `<p class="section-helper text-muted">${escapeHtml(quickWinsHelper)}</p>` : ""}
      <div class="planner-bucket-cards">${quickWinCards || `<p class="planner-bucket-empty">${escapeHtml(plannerT.emptyQuickWins ?? "No quick wins detected.")}</p>`}</div>
    </section>
  `;

  return `
    <div class="planner-page">
      <div class="overview-section">
        <h2 class="page-section-title section-title-caps">${escapeHtml(title)}</h2>
        <p class="section-helper text-muted">${escapeHtml(helper)}</p>
      </div>
      ${planningSummaryHtml}
      ${topTargetsSection}
      ${extractionsSection}
      ${quickWinsSection}
    </div>
  `;
}

export function renderHtmlReport(
  snapshot: AnalysisSnapshot,
  extras?: {
    snapshotHistory?: SnapshotSummary[];
    snapshotComparisons?: SnapshotComparison[];
  }
): string {
  const t = getTranslations();
  const { result } = snapshot;
  const summary = result.workspaceSummary;
  const riskBadgeClass = escapeHtml((summary.riskLevel ?? "low").toLowerCase());
  const snapshotHistory = extras?.snapshotHistory ?? [];
  const snapshotComparisons = extras?.snapshotComparisons ?? [];
  const componentsTop = [...result.components]
    .sort((a, b) => b.findingCount - a.findingCount)
    .slice(0, 25);

  const componentsRows = componentsTop
    .map((c) => {
      const sev = c.highestSeverity === "none" ? "low" : c.highestSeverity;
      return `<tr>
  <td class="path">${escapeHtml(c.filePath)}</td>
  <td>${escapeHtml(c.exportName ?? "")}</td>
  <td>${escapeHtml(c.kind)}</td>
  <td>${c.lineCount}</td>
  <td>${c.importCount}</td>
  <td>${c.hooksUsed.length}</td>
  <td>${c.findingCount}</td>
  <td class="severity ${escapeHtml(sev)}"><span class="badge ${escapeHtml(sev)}">${escapeHtml(sev)}</span></td>
</tr>`;
    })
    .join("\n");

  const historyRows = snapshotHistory
    .slice(0, 20)
    .map((s) => {
      return `<tr>
  <td class="path">${escapeHtml(s.generatedAt)}</td>
  <td class="path">${escapeHtml(s.snapshotHash)}</td>
  <td class="path">${escapeHtml(s.analyzerVersion)}</td>
</tr>`;
    })
    .join("\n");

  const compareRows = snapshotComparisons
    .slice(0, 20)
    .map((c) => {
      const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);
      return `<tr>
  <td class="path">${escapeHtml(c.generatedAt)}</td>
  <td class="path">${escapeHtml(c.snapshotHash)}</td>
  <td>${sign(c.deltas.projectCount)}</td>
  <td>${sign(c.deltas.componentCount)}</td>
  <td>${sign(c.deltas.totalFindings)}</td>
  <td>${c.deltas.riskLevelChanged ? "Yes" : "No"}</td>
</tr>`;
    })
    .join("\n");

  const pages = {
    overview: "Overview",
    components: "Components",
    patterns: "Patterns",
    rules: "Rules",
    structure: "Structure",
    planner: "Planner",
  } as const;

  const ruleViolationCounts = result.ruleViolationCounts ?? {};
  const ruleToAffectedComponents = result.ruleToAffectedComponents ?? {};
  const totalComponents = summary.componentCount ?? result.components.length;
  const enrichedRules = enrichRulesWithWorkspaceData({
    rules: RULES_REGISTRY,
    ruleViolationCounts,
    ruleToAffectedComponents,
    totalComponents,
  });
  const enrichedById = new Map(enrichedRules.map((e) => [e.rule.id, e]));
  const topActionable = getTopActionableRules(enrichedRules, 5);

  const overviewComparePanel =
    snapshotHistory.length > 0
      ? (() => {
          const ov = t.overview as Record<string, string | undefined>;
          const cta = ov.compareCta ?? "Compare with previous snapshot";
          const detailBtn = ov.compareDetails ?? "Details";
          const changeLbl = ov.compareChange ?? "Change baseline";
          const clearLbl = ov.compareClear ?? "Clear";
          return `
    <div id="overview-compare-panel" class="overview-compare-panel overview-section" data-overview-compare-panel>
      <div class="overview-compare-inner" data-overview-compare-inner>
        <div class="overview-compare-idle" data-overview-compare-idle>
          <button type="button" class="overview-compare-cta-btn" data-overview-compare-open>${escapeHtml(cta)}</button>
        </div>
        <div class="overview-compare-active" data-overview-compare-active hidden>
          <p class="overview-compare-baseline text-muted" data-overview-compare-baseline></p>
          <p class="overview-compare-summary overview-compare-summary-trigger" data-overview-compare-summary data-overview-compare-summary-open role="button" tabindex="0" title="${escapeHtml(detailBtn)}"></p>
          <p class="overview-compare-top-area text-muted" data-overview-compare-top-area hidden></p>
          <div class="overview-compare-actions">
            <button type="button" class="overview-compare-details-btn" data-overview-compare-details-open>${escapeHtml(detailBtn)}</button>
            <button type="button" class="overview-compare-change-btn" data-overview-compare-change>${escapeHtml(changeLbl)}</button>
            <button type="button" class="overview-compare-clear-btn" data-overview-compare-clear>${escapeHtml(clearLbl)}</button>
          </div>
        </div>
      </div>
    </div>`;
        })()
      : "";

  const overviewHtml = `
    <div class="overview-section">
      <h2 class="page-section-title section-title-caps" data-i18n="overview.workspace">Workspace</h2>
      <p class="section-helper text-muted">${escapeHtml(result.workspacePath)}</p>
      <div class="dashboard-cards">
        <div class="dashboard-card"><div class="label">Projects</div><div class="value">${summary.projectCount}</div></div>
        <div class="dashboard-card"><div class="label">Components</div><div class="value">${summary.componentCount}</div></div>
        <div class="dashboard-card"><div class="label">Total findings</div><div class="value">${summary.totalFindings}</div></div>
        <div class="dashboard-card dashboard-card-badge"><div class="label">Risk</div><div class="value"><span class="risk-badge ${escapeHtml(summary.riskLevel)}">${escapeHtml(summary.riskLevel)}</span></div></div>
      </div>
    </div>
    ${overviewComparePanel}
    <div class="overview-section">
      <h2 class="page-section-title section-title-caps">Top components (by findings)</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>File</th>
              <th>Export</th>
              <th>Kind</th>
              <th>Lines</th>
              <th>Imports</th>
              <th>Hooks</th>
              <th>Findings</th>
              <th>Severity</th>
            </tr>
          </thead>
          <tbody>
            ${componentsRows || `<tr><td colspan="8" class="text-muted">No components detected.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
    <div class="overview-section">
      <h2 class="page-section-title section-title-caps">Snapshot history</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Generated</th>
              <th>Snapshot hash</th>
              <th>Analyzer version</th>
            </tr>
          </thead>
          <tbody>
            ${historyRows || `<tr><td colspan="3" class="text-muted">No previous snapshots found.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
    <div class="overview-section">
      <h2 class="page-section-title section-title-caps">Snapshot comparisons (vs current)</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Previous generated</th>
              <th>Previous hash</th>
              <th>Δ Projects</th>
              <th>Δ Components</th>
              <th>Δ Findings</th>
              <th>Risk changed</th>
            </tr>
          </thead>
          <tbody>
            ${compareRows || `<tr><td colspan="6" class="text-muted">No comparisons available.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const tf = t.filters as Record<string, string | undefined>;
  const tc = t.components as Record<string, string | undefined>;
  const filtersLabel = (t.filters as Record<string, string | undefined>).sortBy ?? "Sort by";
  const pageTitle = (t.components as Record<string, string | undefined>).title ?? "Components";
  const pageHelper = (t.components as Record<string, string | undefined>).filterHelper ?? "";
  const searchPlaceholder = tf.searchPlaceholder ?? "Search components…";
  const searchAriaLabel = tf.searchAriaLabel ?? searchPlaceholder;
  const searchHelper = tf.searchHelper ?? "";
  const clearSearchLabel = (t.actions as Record<string, string | undefined>).clearSearch ?? "Clear search";
  const sortOptions = [
    { value: "highest-risk", label: tf.sortHighestRisk ?? "Highest risk" },
    { value: "line-count", label: tf.sortLineCount ?? "Line count" },
    { value: "dependency-count", label: tf.sortDependencyCount ?? "Dependency count" },
    { value: "warning-count", label: tf.sortWarningCount ?? "Warning count" },
    { value: "severity", label: tf.sortSeverity ?? "Severity (highest first)" },
    { value: "name", label: tf.sortName ?? "Name" },
  ];
  const sortHelper = tf.sortHelper ?? "";
  const showHealthyLabel = tc.showHealthyComponents ?? "Show healthy components";
  const pageSizeLabel = (t.filters as Record<string, string | undefined>).pageSize ?? "Per page";
  const baselineBarLabel = tc.explorerBaselineActive ?? "Comparing against snapshot: {date}";
  const baselineBarMulti = tc.explorerBaselineActiveMulti ?? "{count} baseline snapshots selected.";
  const baselineClearLbl = tc.explorerBaselineClearAll ?? "Clear compare";
  const baselineProjectTpl = tc.explorerBaselineComparingProject ?? "Comparing project: {project}";
  const baselineSnapshotTpl = tc.explorerBaselineSnapshotLabel ?? "Baseline snapshot: {date}";
  const baselineChangeLbl = tc.explorerChangeBaseline ?? "Change baseline";
  const componentsCompareCta = tf.componentsCompareCta ?? "Compare components with a previous snapshot";

  const componentsFiltersHtml = `
    <div class="components-page-header">
      <h2 class="page-section-title section-title-caps">${escapeHtml(pageTitle)}</h2>
      ${pageHelper ? `<p class="section-helper text-muted">${escapeHtml(pageHelper)}</p>` : ""}
    </div>
    <div class="components-compare-entry" data-components-compare-entry>
      <button type="button" class="components-compare-entry-btn" data-components-compare-open ${snapshotHistory.length > 0 ? "" : `disabled aria-disabled="true"`}>${escapeHtml(componentsCompareCta)}</button>
    </div>
    <div id="components-explorer-baseline-bar" class="components-explorer-baseline-bar" hidden aria-live="polite">
      <div class="components-explorer-baseline-main">
        <p id="components-explorer-baseline-project-line" class="components-explorer-baseline-line components-explorer-baseline-project-line" data-template-project="${escapeHtml(baselineProjectTpl)}"></p>
        <p id="components-explorer-baseline-snapshot-line" class="components-explorer-baseline-line text-muted components-explorer-baseline-snapshot-line" data-template-snapshot="${escapeHtml(baselineSnapshotTpl)}"></p>
        <p id="components-explorer-baseline-summary" class="components-explorer-baseline-summary-line text-muted"></p>
        <p id="components-explorer-baseline-legacy-text" class="components-explorer-baseline-text" hidden data-baseline-template-single="${escapeHtml(baselineBarLabel)}" data-baseline-template-multi="${escapeHtml(baselineBarMulti)}"></p>
      </div>
      <div class="components-explorer-baseline-actions">
        <button type="button" id="components-explorer-baseline-change" class="components-baseline-action-btn" hidden>${escapeHtml(baselineChangeLbl)}</button>
        <button type="button" id="components-explorer-baseline-clear" class="components-baseline-clear-btn" hidden>${escapeHtml(baselineClearLbl)}</button>
      </div>
    </div>
    <div class="components-explorer-filters" id="components-filters">
      <input type="hidden" id="filter-rule-id" value="" />
      <input type="hidden" id="filter-structure-concern" value="" />
      <input type="hidden" id="filter-project" value="" />
      <div class="components-explorer-filters-primary">
        <div class="components-search-row">
          <div class="components-search-wrap">
            <input type="search" id="components-search" class="components-search-input" placeholder="${escapeHtml(searchPlaceholder)}" aria-label="${escapeHtml(searchAriaLabel)}"${searchHelper ? ` aria-describedby="components-search-desc"` : ""} autocomplete="off" />
            <button type="button" id="components-search-clear" class="components-search-clear" hidden aria-label="${escapeHtml(clearSearchLabel)}">${escapeHtml(clearSearchLabel)}</button>
          </div>
          ${searchHelper ? `<p id="components-search-desc" class="components-search-helper text-muted">${escapeHtml(searchHelper)}</p>` : ""}
          <p id="components-search-match-count" class="components-search-match-count text-muted" role="status" aria-live="polite"></p>
        </div>
        <div class="components-explorer-filters-row">
          <div class="components-sort-wrap">
            <label class="components-sort-label">${escapeHtml(filtersLabel)}:
              <select id="components-sort" aria-describedby="components-sort-desc">
                ${sortOptions.map((o) => `<option value="${escapeHtml(o.value)}">${escapeHtml(o.label)}</option>`).join("")}
              </select>
            </label>
            <p id="components-sort-desc" class="components-sort-helper text-muted">${escapeHtml(sortHelper)}</p>
          </div>
          <label>${escapeHtml(pageSizeLabel)}:
            <select id="components-page-size">
              <option value="25" selected>25</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </select>
          </label>
        </div>
      </div>
      <div class="components-explorer-filters-secondary">
        <label>${escapeHtml((t.filters as Record<string, string | undefined>).issueType ?? "Issue type")}:
          <select id="filter-issue-type">
            <option value="all">${escapeHtml((t.filters as Record<string, string | undefined>).allTypes ?? "All types")}</option>
          </select>
        </label>
        <label>${escapeHtml((t.filters as Record<string, string>).severity ?? "Severity")}:
          <select id="filter-severity">
            <option value="all">${escapeHtml((t.filters as Record<string, string>).all ?? "All")}</option>
            <option value="CRITICAL">${escapeHtml((t.severity as Record<string, string>).critical ?? "Critical")}</option>
            <option value="HIGH">${escapeHtml((t.severity as Record<string, string>).high ?? "High")}</option>
            <option value="WARNING">${escapeHtml((t.severity as Record<string, string>).warning ?? "Warning")}</option>
            <option value="LOW">${escapeHtml((t.severity as Record<string, string>).low ?? "Low")}</option>
          </select>
        </label>
        <label class="components-show-healthy-wrap">
          <input type="checkbox" id="show-healthy-components" />
          ${escapeHtml(showHealthyLabel)}
        </label>
        <div class="components-compare-filter-wrap">
          <label class="components-compare-filter-label">${escapeHtml(tf.compareBaseline ?? "Compare vs baseline")}
            <select id="filter-compare-diff" aria-describedby="filter-compare-diff-desc" disabled>
              <option value="all">${escapeHtml(tf.compareAll ?? "All (compare)")}</option>
              <option value="changed-only">${escapeHtml(tf.compareChangedOnly ?? "Changed only")}</option>
              <option value="worse">${escapeHtml(tf.compareWorse ?? "Worse")}</option>
              <option value="better">${escapeHtml(tf.compareBetter ?? "Better")}</option>
              <option value="resolved">${escapeHtml(tf.compareResolved ?? "Resolved")}</option>
              <option value="new">${escapeHtml(tf.compareNew ?? "New")}</option>
              <option value="issue-changed">${escapeHtml(tf.compareIssueChanged ?? "Issue changed")}</option>
            </select>
          </label>
          <p id="filter-compare-diff-desc" class="components-compare-filter-helper text-muted">${escapeHtml(tf.compareFilterHelper ?? "")}</p>
        </div>
      </div>
    </div>`;

  const explorerItems = snapshot.componentsExplorerItems ?? [];
  const rowHtml = explorerItems
    .map((it) => {
      const displayName =
        it.exportName?.trim() ||
        it.fileName?.trim() ||
        (it.filePath ? it.filePath.replace(/\\/g, "/").split("/").pop() : "") ||
        "Component";
      const sev = canonicalSeverityFromReactHighest(it.highestSeverity);
      const triggeredRuleIds = (it.triggeredRuleIds ?? []).filter(Boolean);
      const ruleIdsAttr =
        triggeredRuleIds.length > 0
          ? `data-rule-ids="${escapeHtml(triggeredRuleIds.join(" "))}"`
          : "";
      const riskScore = Math.max(
        0,
        (it.findingCount ?? 0) +
          (sev.canonical === "CRITICAL" ? 50 : sev.canonical === "HIGH" ? 20 : sev.canonical === "WARNING" ? 5 : 0)
      );
      const dataAttrs = [
        `data-file-path="${escapeHtml(it.filePath)}"`,
        `data-search="${escapeHtml(it.searchText ?? "")}"`,
        `data-severity="${escapeHtml(sev.canonical)}"`,
        `data-line-count="${escapeHtml(String(it.lineCount ?? ""))}"`,
        `data-dependency-count="${escapeHtml(String(it.importCount ?? ""))}"`,
        `data-warning-count="${escapeHtml(String(it.findingCount ?? 0))}"`,
        `data-risk-score="${riskScore}"`,
        `data-name="${escapeHtml(displayName.toLowerCase())}"`,
        ruleIdsAttr,
      ]
        .filter(Boolean)
        .join(" ");
      const viewDetailsLabel = (t.actions as Record<string, string | undefined>).viewDetails ?? "View Details";
      return `
    <div class="component-explorer-row component-explorer-row-compact severity-${sev.className}" ${dataAttrs} role="button" tabindex="0">
      <div class="comp-row-primary">
        <span class="comp-row-name" title="${escapeHtml(it.filePath)}">${escapeHtml(displayName)}</span>
        <span class="component-explorer-compare-badges" data-compare-badges-slot="true" aria-hidden="true"></span>
      </div>
      <div class="comp-row-smell">
        <span class="badge ${escapeHtml(sev.className)}">${escapeHtml(sev.canonical)}</span>
      </div>
      <div class="comp-row-summary">
        <span class="component-explorer-action">${escapeHtml(`${it.findingCount ?? 0} findings`)}</span>
      </div>
      <div class="comp-row-action">
        <button type="button" class="view-details-btn component-explorer-view-btn" data-file-path="${escapeHtml(it.filePath)}">${escapeHtml(viewDetailsLabel)}</button>
      </div>
    </div>`;
    })
    .join("");
  const listHtml = `<div class="component-explorer-list">${rowHtml}</div>`;

  const total = explorerItems.length;
  const defaultPageSize = 25;
  const endRange = Math.min(defaultPageSize, total);
  const summaryStrip = `<div class="components-summary-strip" role="status" aria-live="polite">
    <div class="components-summary-primary" id="components-summary-primary">${escapeHtml(`Showing 1–${endRange} of ${total} matching · ${total} in this list`)}</div>
    <div class="components-summary-secondary" id="components-summary-secondary"></div>
    <div class="components-compare-summary" id="components-compare-summary" hidden></div>
  </div>`;
  const activeFiltersHtml = `<div class="components-active-filters" id="components-active-filters" role="region" aria-label="${escapeHtml(tc.activeFiltersRegion ?? "Active filters and sort")}"></div>`;
  const paginationHtml = `
    <div class="components-pagination" id="components-pagination">
      <button type="button" class="pagination-btn" id="pagination-prev" aria-label="Previous page">‹ Prev</button>
      <span class="pagination-pages" id="pagination-pages"></span>
      <button type="button" class="pagination-btn" id="pagination-next" aria-label="Next page">Next ›</button>
    </div>`;
  const emptyDetail =
    (t.empty as Record<string, string | undefined>).noMatchFiltersDetail ??
    "Active filters appear as chips below the toolbar. Remove chips or use Clear all filters.";
  const emptyStateHtml = `
    <div class="components-explorer-empty components-empty-state-filtered" id="components-explorer-empty" style="display:none">
      <p class="components-explorer-empty-title" id="components-explorer-empty-title">${escapeHtml((t.empty as Record<string, string | undefined>).noMatchFilters ?? "No components match the current filters.")}</p>
      <p class="components-explorer-empty-hint" id="components-explorer-empty-hint">${escapeHtml((t.empty as Record<string, string | undefined>).noMatchFiltersHint ?? "Try adjusting filters or clearing them to see more results.")}</p>
      <p class="components-explorer-empty-detail">${escapeHtml(emptyDetail)}</p>
      <p class="components-explorer-empty-actions">
        <button type="button" id="components-reset-filters" class="btn-primary">${escapeHtml(tc.clearAllFilters ?? (t.actions as Record<string, string | undefined>).resetFilters ?? "Clear all filters")}</button>
      </p>
    </div>`;

  const componentsHtml =
    componentsFiltersHtml +
    activeFiltersHtml +
    summaryStrip +
    `<div class="components-explorer-list-wrap" id="components-explorer-list-wrap" data-total-components="${totalComponents}">${listHtml}</div>` +
    paginationHtml +
    emptyStateHtml;

  const patternsHtml = `
    <div class="patterns-page">
      <div class="overview-section">
        <h2 class="page-section-title section-title-caps">Patterns</h2>
        <p class="section-helper text-muted">Recurring architecture and implementation patterns detected in this React workspace.</p>
      </div>
      <div class="overview-section">
        <h2 class="page-section-title section-title-caps">Detected patterns</h2>
        ${
          snapshot.patternData && snapshot.patternData.meta && snapshot.patternData.meta.totalPatterns > 0
            ? (() => {
                const entries = Object.values(snapshot.patternData.patterns ?? {});
                const total = summary.componentCount ?? result.components.length;
                const grid = entries
                  .sort((a, b) => (b.meta?.count ?? 0) - (a.meta?.count ?? 0))
                  .map((p) => {
                    const count = p.meta?.count ?? 0;
                    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                    const impact = p.meta?.impactLevel ?? "low";
                    const area = p.meta?.mostAffectedAreaForPattern;
                    const key = p.key || "";
                    const colorClass =
                      key === "TEMPLATE_HEAVY_COMPONENT"
                        ? "pattern-card-color-template"
                        : key === "GOD_COMPONENT"
                          ? "pattern-card-color-god"
                          : key === "CLEANUP_RISK_COMPONENT"
                            ? "pattern-card-color-cleanup"
                            : key === "ORCHESTRATION_HEAVY_COMPONENT"
                              ? "pattern-card-color-orchestration"
                              : key === "LIFECYCLE_RISKY_COMPONENT"
                                ? "pattern-card-color-lifecycle"
                                : "";
                    return `
        <div class="pattern-card pattern-card-impact-${escapeHtml(impact)} ${colorClass}">
          <div class="pattern-card-header">
            <div class="pattern-card-title">
              <div class="pattern-card-impact-badge">${escapeHtml(impact)}</div>
              <h3 class="pattern-card-name">${escapeHtml(p.name || p.key || "Pattern")}</h3>
            </div>
          </div>
          <div class="pattern-card-meta">
            <span class="pattern-card-count">${count} components</span>
            <span class="pattern-card-pct">(${pct}%)</span>
          </div>
          ${
            area
              ? `<div class="pattern-card-area text-muted">Most affected: <span class="pattern-card-area-value">${escapeHtml(area)}</span></div>`
              : `<div class="pattern-card-area text-muted">Most affected: <span class="pattern-card-area-value">—</span></div>`
          }
          <div class="pattern-card-actions">
            <button type="button" class="btn-primary pattern-explore-btn" data-pattern-key="${escapeHtml(p.key || "")}">Explore</button>
          </div>
        </div>`;
                  })
                  .join("");

                const purpose = `
        <div class="patterns-page-purpose-minimal">
          <span class="patterns-page-purpose-label">How to use this page:</span>
          <ul class="patterns-page-purpose-bullets">
            <li>Start with high-impact patterns.</li>
            <li>Use Explore to see the affected components and a suggested first action.</li>
            <li>Jump to Components to investigate and refactor safely.</li>
          </ul>
        </div>`;

                return `${purpose}<div class="pattern-overview-grid">${grid}</div>
        <div class="patterns-cta-block">
          <h3 class="patterns-cta-title">Where to go next</h3>
          <div class="patterns-cta-links">
            <a class="patterns-cta-link patterns-cta-primary" href="#components" data-page="components" data-page-label="${escapeHtml(pages.components)}">Explore components</a>
            <a class="patterns-cta-link" href="#rules" data-page="rules" data-page-label="${escapeHtml(pages.rules)}">Review rules</a>
          </div>
        </div>`;
              })()
            : `
        <div class="pattern-empty-state">
          <div class="pattern-empty-message">No patterns detected yet.</div>
          <div class="pattern-empty-hint">Patterns are derived from rule findings. Start by reviewing affected components and rules.</div>
          <div class="pattern-empty-links">
            <a class="pattern-empty-link" href="#components" data-page="components" data-page-label="${escapeHtml(pages.components)}">Explore components</a>
            <a class="pattern-empty-link" href="#rules" data-page="rules" data-page-label="${escapeHtml(pages.rules)}">Review rules</a>
          </div>
        </div>`
        }
      </div>
    </div>
  `;

  const rulesByCategory = getRulesByCategory();
  const categoryLabels: Record<string, string> = {
    "component-size": (t.rules as Record<string, string>).categoryComponentSize,
    "template-complexity": (t.rules as Record<string, string>).categoryTemplateComplexity,
    "responsibility-god": (t.rules as Record<string, string>).categoryResponsibilityGod,
    "lifecycle-cleanup": (t.rules as Record<string, string>).categoryLifecycleCleanup,
    "dependency-orchestration": (t.rules as Record<string, string>).categoryDependencyOrchestration,
  };
  const triggeredCount = RULES_REGISTRY.filter((r) => (ruleViolationCounts[r.id] ?? 0) > 0).length;
  const notTriggeredCount = RULES_REGISTRY.length - triggeredCount;
  const mostTriggered = Object.entries(ruleViolationCounts)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])[0];
  const mostTriggeredLabel =
    mostTriggered && mostTriggered[0]
      ? `${mostTriggered[0]} (${mostTriggered[1]})`
      : (t.rules as Record<string, string>).summaryMostTriggeredNone ?? "—";
  const filterAll = (t.rules as Record<string, string>).filterAll ?? "All";
  const categoryOptions = Array.from(rulesByCategory.keys()).map(
    (cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(categoryLabels[cat] ?? cat)}</option>`
  );
  const tr = t.rules as Record<string, string | undefined>;
  const pageIdentityPurpose = tr.pageIdentityPurpose ?? "Architectural rules Modulens uses";
  const pageIdentityContext = tr.pageIdentityContext ?? "How often they triggered in this workspace";
  const pageIdentityAction = tr.pageIdentityAction ?? "How to inspect affected components";
  const summaryTotalFindings = tr.summaryTotalFindings ?? "Warnings";
  const summaryTotalFindingsHelper = tr.summaryTotalFindingsHelper;
  const summaryTriggered = tr.summaryTriggered ?? "Triggered in workspace";
  const summaryNotTriggered = tr.summaryNotTriggered ?? "Not triggered";
  const topRulesTitle = tr.topRulesToActOnFirst ?? "Top rules to act on first";
  const topRulesHelper = tr.topRulesToActOnFirstHelper ?? "Prioritized by impact, severity, and affected components.";
  const sortByLabel = tr.sortBy ?? "Sort by";
  const sortByPriority = tr.sortByPriority ?? "Priority";
  const sortByAffected = tr.sortByAffected ?? "Affected components";
  const sortByCount = tr.sortByCount ?? "Violation count";
  const sortByCategory = tr.sortByCategory ?? "Category";

  let rulesInnerHtml = `
    <div class="rules-page-identity">
      <p class="rules-page-identity-purpose">${escapeHtml(pageIdentityPurpose)}</p>
      <p class="rules-page-identity-context">${escapeHtml(pageIdentityContext)}</p>
      <p class="rules-page-identity-action">${escapeHtml(pageIdentityAction)}</p>
      ${summaryTotalFindingsHelper ? `<p class="section-helper text-muted">${escapeHtml(summaryTotalFindingsHelper)}</p>` : ""}
    </div>
    <div class="rules-summary-block">
      <div class="rules-summary-item">
        <span class="rules-summary-label">${escapeHtml(summaryTotalFindings)}</span>
        <span class="rules-summary-value">${summary.totalFindings}</span>
      </div>
      <div class="rules-summary-item">
        <span class="rules-summary-label">${escapeHtml((t.rules as Record<string, string>).summaryTotalRules ?? "Total rules")}</span>
        <span class="rules-summary-value">${RULES_REGISTRY.length}</span>
      </div>
      <div class="rules-summary-item">
        <span class="rules-summary-label">${escapeHtml((t.rules as Record<string, string>).summaryCategories ?? "Categories")}</span>
        <span class="rules-summary-value">${rulesByCategory.size}</span>
      </div>
      <div class="rules-summary-item">
        <span class="rules-summary-label">${escapeHtml(summaryTriggered)}</span>
        <span class="rules-summary-value">${triggeredCount}</span>
      </div>
      <div class="rules-summary-item">
        <span class="rules-summary-label">${escapeHtml(summaryNotTriggered)}</span>
        <span class="rules-summary-value">${notTriggeredCount}</span>
      </div>
      <div class="rules-summary-item">
        <span class="rules-summary-label">${escapeHtml((t.rules as Record<string, string>).summaryMostTriggered ?? "Most triggered")}</span>
        <span class="rules-summary-value">${escapeHtml(mostTriggeredLabel)}</span>
      </div>
    </div>`;

  if (topActionable.length > 0) {
    rulesInnerHtml += `
    <div class="top-actionable-rules-section">
      <h2 class="page-section-title">${escapeHtml(topRulesTitle)}</h2>
      <p class="section-helper text-muted">${escapeHtml(topRulesHelper)}</p>
      <div class="top-actionable-rules-list" id="top-actionable-rules-list">
        ${topActionable
          .map((e) => {
            const r = e.rule;
            return `<div class="top-actionable-rule-card" role="button" tabindex="0" data-rule-id="${escapeHtml(r.id)}">
              <h3 class="top-actionable-rule-title">${escapeHtml(r.title)}</h3>
              <div class="top-actionable-rule-meta">
                <span class="badge ${escapeHtml(String(r.severity).toLowerCase())}">${escapeHtml(String(r.severity))}</span>
                <span class="top-actionable-rule-usage">${e.violationCount} hits · ${e.affectedComponentCount} components</span>
              </div>
              <p class="top-actionable-rule-action">${escapeHtml(r.suggestedAction ?? "")}</p>
            </div>`;
          })
          .join("")}
      </div>
    </div>`;
  }

  rulesInnerHtml += `
    <div class="rules-filter-bar">
      <div class="rules-filter-primary">
        <div class="rules-filter-row rules-filter-row-search">
          <label for="rules-filter-search">${escapeHtml((t.rules as Record<string, string>).filterSearch ?? "Search")}</label>
          <input type="text" id="rules-filter-search" placeholder="${escapeHtml((t.rules as Record<string, string>).filterSearch ?? "Search")}" class="rules-filter-search-input" />
        </div>
        <div class="rules-filter-row">
          <label for="rules-filter-triggered">${escapeHtml((t.rules as Record<string, string>).filterTriggered ?? "Triggered")}</label>
          <select id="rules-filter-triggered">
            <option value="">${escapeHtml(filterAll)}</option>
            <option value="true">${escapeHtml((t.rules as Record<string, string>).filterTriggeredOnly ?? "Triggered only")}</option>
            <option value="false">${escapeHtml((t.rules as Record<string, string>).filterNotTriggered ?? "Not triggered")}</option>
          </select>
        </div>
      </div>
      <div class="rules-filter-secondary">
        <div class="rules-filter-row">
          <label for="rules-filter-sort">${escapeHtml(sortByLabel)}</label>
          <select id="rules-filter-sort">
            <option value="priority">${escapeHtml(sortByPriority)}</option>
            <option value="affected">${escapeHtml(sortByAffected)}</option>
            <option value="count">${escapeHtml(sortByCount)}</option>
            <option value="category">${escapeHtml(sortByCategory)}</option>
          </select>
        </div>
        <div class="rules-filter-row">
          <label for="rules-filter-category">${escapeHtml((t.rules as Record<string, string>).filterCategory ?? "Category")}</label>
          <select id="rules-filter-category">
            <option value="">${escapeHtml(filterAll)}</option>
            ${categoryOptions.join("")}
          </select>
        </div>
        <div class="rules-filter-row">
          <label for="rules-filter-severity">${escapeHtml((t.rules as Record<string, string>).filterSeverity ?? "Severity")}</label>
          <select id="rules-filter-severity">
            <option value="">${escapeHtml(filterAll)}</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="warning">Warning</option>
            <option value="low">Low</option>
            <option value="info">Info</option>
          </select>
        </div>
      </div>
    </div>
    <div class="rules-showing-strip" id="rules-showing-strip"></div>`;

  for (const [category, rules] of Array.from(rulesByCategory.entries())) {
    const label = categoryLabels[category] ?? category;
    rulesInnerHtml += `<div class="rules-category-section" data-category="${escapeHtml(category)}">`;
    rulesInnerHtml += `<h2 class="page-section-title">${escapeHtml(label)}</h2>`;
    rulesInnerHtml += `<div class="card-list rules-card-list">`;
    for (const rule of rules) {
      const e = enrichedById.get(rule.id);
      const vCount = e?.violationCount ?? ruleViolationCounts[rule.id] ?? 0;
      const aCount = e?.affectedComponentCount ?? ruleToAffectedComponents[rule.id]?.length ?? 0;
      const pr = e?.priorityScore ?? 0;
      rulesInnerHtml += renderRuleCard({
        id: rule.id,
        title: rule.title,
        category,
        severity: String(rule.severity).toLowerCase(),
        triggered: vCount > 0,
        violationCount: vCount,
        affectedCount: aCount,
        priorityScore: pr,
      });
    }
    rulesInnerHtml += `</div></div>`;
  }

  const rulesHtml = `<div class="rules-page">${rulesInnerHtml}</div>`;

  const structureHtml = renderStructurePage(result.structureConcerns, t);

  const plannerHtml = renderPlannerPage({ snapshot, t });

  const placeholder = (title: string) => `
    <div class="overview-section">
      <h2 class="page-section-title section-title-caps">${escapeHtml(title)}</h2>
      <div class="empty-state empty-state-contextual">
        Not available for React analyzer yet.
      </div>
    </div>
  `;

  const ICON_OVERVIEW = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2" width="5" height="5" rx="1"/><rect x="9" y="2" width="5" height="5" rx="1"/><rect x="2" y="9" width="5" height="5" rx="1"/><rect x="9" y="9" width="5" height="5" rx="1"/></svg>`;
  const ICON_COMPONENTS = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 4h12M2 8h12M2 12h8"/></svg>`;
  const ICON_PATTERNS = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2" width="4" height="4"/><rect x="10" y="2" width="4" height="4"/><rect x="2" y="10" width="4" height="4"/><rect x="10" y="10" width="4" height="4"/><path d="M6 4h4M6 12h4M4 6v4M12 6v4"/></svg>`;
  const ICON_PLANNER = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 4h12v9H2z"/><path d="M2 6h12M5 2v4M11 2v4"/></svg>`;
  const ICON_RULES = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 3h12v10H2z"/><path d="M5 6h6M5 8h6M5 10h4"/></svg>`;
  const ICON_STRUCTURE = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 3h4v4H2z"/><path d="M10 3h4v4h-4z"/><path d="M2 9h4v4H2z"/><path d="M10 9h4v4h-4z"/><path d="M6 2v2M6 12v2M6 6v4M2 6h2M12 6h2M2 10h2M12 10h2"/></svg>`;

  const pageIcon: Record<keyof typeof pages, string> = {
    overview: ICON_OVERVIEW,
    components: ICON_COMPONENTS,
    patterns: ICON_PATTERNS,
    rules: ICON_RULES,
    structure: ICON_STRUCTURE,
    planner: ICON_PLANNER,
  };

  const sidebarNav = (pageId: keyof typeof pages, enabled: boolean) => {
    const label = pages[pageId];
    const disabledAttrs = enabled
      ? ""
      : ` aria-disabled="true" tabindex="-1" style="opacity:0.55; cursor:not-allowed;"`;
    return `<a href="#${pageId}" data-page="${pageId}" data-page-label="${escapeHtml(label)}" class="nav-link"${disabledAttrs}><span class="nav-icon">${pageIcon[pageId]}</span><span class="nav-label">${escapeHtml(label)}</span></a>`;
  };

  const sidebarHtml = `
    <aside class="sidebar">
      <div class="sidebar-brand">
        <span class="sidebar-brand-title">Modulens</span>
        <span class="sidebar-brand-subtitle">Architecture Intelligence</span>
      </div>
      <nav class="sidebar-nav">
        <div class="sidebar-nav-group">
          <span class="sidebar-nav-group-label">Analysis</span>
          ${sidebarNav("overview", true)}
          ${sidebarNav("components", true)}
          ${sidebarNav("patterns", true)}
          ${sidebarNav("structure", true)}
          ${sidebarNav("planner", true)}
        </div>
        <div class="sidebar-nav-group sidebar-nav-group-reference">
          <span class="sidebar-nav-group-label">Reference</span>
          ${sidebarNav("rules", true)}
        </div>
      </nav>
    </aside>
  `;

  const topBarHtml = `
    <div class="top-bar">
      <div class="top-bar-left">
        <h1 id="page-title" class="page-title">${escapeHtml(pages.overview)}</h1>
        <span class="workspace-meta">${escapeHtml(result.workspacePath)}</span>
        <span class="workspace-meta">${escapeHtml(result.generatedAt)}</span>
        <span class="risk-badge ${riskBadgeClass}">${escapeHtml(summary.riskLevel)} Risk</span>
      </div>
      <div class="top-actions">
        <button type="button" class="export-btn" id="export-report-btn" disabled style="opacity:0.6; cursor:not-allowed;">Export</button>
      </div>
    </div>
  `;

  const modalActions = t.actions as Record<string, string | undefined>;
  const modalFilters = t.filters as Record<string, string | undefined>;
  const modalOverview = t.overview as Record<string, string | undefined>;

  const detailModalShell = `
    <div id="detail-modal-overlay" class="detail-modal-overlay" aria-hidden="true" role="dialog" aria-modal="true" aria-labelledby="detail-modal-title">
      <div class="detail-modal" role="document">
        <div class="detail-modal-header">
          <button type="button" class="detail-modal-back" id="detail-modal-back" aria-label="${escapeHtml(modalActions.back ?? "Back")}" style="display:none">← ${escapeHtml(modalActions.back ?? "Back")}</button>
          <div class="detail-modal-title-wrap">
            <h2 id="detail-modal-title" class="detail-modal-title">Detail</h2>
            <span id="detail-modal-subtitle" class="detail-modal-subtitle"></span>
          </div>
          <button type="button" class="detail-modal-close" id="detail-modal-close" aria-label="${escapeHtml(modalActions.close ?? "Close")}">×</button>
        </div>
        <div class="detail-modal-body" id="detail-modal-body"></div>
      </div>
    </div>
  `;

  const snapshotCompareModalShell = `
    <div id="snapshot-compare-modal" class="snapshot-compare-modal" hidden aria-hidden="true">
      <div class="snapshot-compare-modal-backdrop" data-snapshot-compare-close tabindex="-1"></div>
      <div class="snapshot-compare-modal-panel" role="dialog" aria-modal="true" aria-labelledby="snapshot-compare-modal-title">
        <h3 id="snapshot-compare-modal-title" class="snapshot-compare-modal-title">${escapeHtml(modalFilters.snapshotCompareModalTitle ?? "Compare with previous snapshot")}</h3>
        <p class="snapshot-compare-modal-helper text-muted">${escapeHtml(modalFilters.snapshotCompareModalHelper ?? "Choose a stored snapshot to compare this run against.")}</p>
        <div class="snapshot-compare-list" data-snapshot-compare-list></div>
        <div class="snapshot-compare-modal-actions">
          <button type="button" class="snapshot-compare-modal-close-btn" data-snapshot-compare-close>${escapeHtml(modalActions.close ?? "Close")}</button>
        </div>
      </div>
    </div>
  `;

  const overviewCompareDetailModalShell = `
    <div id="overview-compare-detail-modal" class="overview-compare-detail-modal" hidden aria-hidden="true">
      <div class="overview-compare-detail-backdrop" data-overview-compare-detail-close tabindex="-1"></div>
      <div class="overview-compare-detail-panel" role="dialog" aria-modal="true" aria-labelledby="overview-compare-detail-title">
        <div class="overview-compare-detail-head">
          <h3 id="overview-compare-detail-title" class="overview-compare-detail-title">${escapeHtml(modalOverview.compareDetailModalTitle ?? "Baseline vs current report")}</h3>
          <button type="button" class="overview-compare-detail-dismiss" data-overview-compare-detail-close aria-label="${escapeHtml(modalOverview.compareDetailClose ?? (modalActions.close ?? "Close"))}">×</button>
        </div>
        <div id="overview-compare-detail-body" class="overview-compare-detail-body" data-overview-compare-detail-body></div>
        <div class="overview-compare-detail-footer">
          <button type="button" class="overview-compare-detail-close-btn" data-overview-compare-detail-close>${escapeHtml(modalOverview.compareDetailClose ?? (modalActions.close ?? "Close"))}</button>
        </div>
      </div>
    </div>
  `;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Modulens Report - ${escapeHtml(result.workspacePath)}</title>
  <style>${REPORT_STYLES}</style>
</head>
<body>
  <div class="report-dashboard">
    ${sidebarHtml}
    <div class="main">
      ${topBarHtml}
      <div class="content">
        <div id="page-overview" class="dashboard-page active" data-page="overview">${overviewHtml}</div>
        <div id="page-components" class="dashboard-page" data-page="components">${componentsHtml}</div>
        <div id="page-patterns" class="dashboard-page" data-page="patterns">${patternsHtml}</div>
        <div id="page-rules" class="dashboard-page" data-page="rules">${rulesHtml}</div>
        <div id="page-structure" class="dashboard-page" data-page="structure">${structureHtml}</div>
        <div id="page-planner" class="dashboard-page" data-page="planner">${plannerHtml}</div>
      </div>
    </div>
  </div>
  ${detailModalShell}
  ${snapshotCompareModalShell}
  ${overviewCompareDetailModalShell}

  <script>
    window.__MODULENS_SNAPSHOT__ = ${safeJsonForInlineScript(snapshot)};
    window.__SNAPSHOT_HISTORY__ = ${safeJsonForInlineScript(snapshotHistory)};
    window.__SNAPSHOT_COMPARISONS__ = ${safeJsonForInlineScript(snapshotComparisons)};
    window.__REPORT_COMPONENT_DETAILS__ = ${safeJsonForInlineScript(snapshot.componentDetailsMap ?? {})};
    window.__PATTERN_DATA__ = ${safeJsonForInlineScript(snapshot.patternData ?? { patterns: {}, meta: { totalPatterns: 0 } })};
    window.__STRUCTURE_BY_TYPE__ = ${safeJsonForInlineScript(Object.fromEntries((result.structureConcerns?.concerns ?? []).map((c) => [c.concernType, c])))};
    window.__STRUCTURE_TO_PATHS__ = ${safeJsonForInlineScript(Object.fromEntries((result.structureConcerns?.concerns ?? []).map((c) => [c.concernType, c.affectedPaths])))};
    window.__RULES_BY_ID__ = ${safeJsonForInlineScript(Object.fromEntries(RULES_REGISTRY.map((r) => [r.id, r])))};
    window.__RULE_VIOLATION_COUNTS__ = ${safeJsonForInlineScript(ruleViolationCounts)};
    window.__RULE_TO_AFFECTED__ = ${safeJsonForInlineScript(ruleToAffectedComponents)};
    window.__TRANSLATIONS__ = ${safeJsonForInlineScript(t)};
  </script>
  <script>
${REPORT_CLIENT_SCRIPT_LITE}
  </script>
</body>
</html>`;
}

