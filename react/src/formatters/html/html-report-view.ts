import type { AnalysisSnapshot } from "../../core/analysis-snapshot";
import type { SnapshotSummary } from "../../report/snapshot-history";
import type { SnapshotComparison } from "../../report/snapshot-compare-precompute";
import { REPORT_STYLES } from "../../report/html/styles";
import { REPORT_CLIENT_SCRIPT_LITE } from "./report-client-script-lite";
import { RULES_REGISTRY, getRulesByCategory } from "../../rules/rule-registry";
import {
  enrichRulesWithWorkspaceData,
  getTopActionableRules,
} from "../../rules/rule-priority";
import { getTranslations } from "../../report/html/i18n/translations";

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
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
        <div class="empty-state empty-state-contextual">
          No pattern intelligence is available yet for the React analyzer.
          <div style="margin-top:10px;">
            <a class="overview-action-link" href="#components" data-page="components" data-page-label="${pages.components}">Explore components</a>
            <a class="overview-action-link" href="#rules" data-page="rules" data-page-label="${pages.rules}">Review rules</a>
          </div>
        </div>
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

  const structureHtml = `
    <div class="structure-page">
      <div class="overview-section">
        <h2 class="page-section-title section-title-caps">Structure</h2>
        <p class="section-helper text-muted">Workspace-level structure concerns and boundary signals.</p>
      </div>
      <div class="overview-section">
        <h2 class="page-section-title section-title-caps">Concerns</h2>
        <div class="empty-state empty-state-contextual">
          Structure analysis is not available yet for the React analyzer.
        </div>
      </div>
    </div>
  `;

  const plannerHtml = `
    <div class="planner-page">
      <div class="overview-section">
        <h2 class="page-section-title section-title-caps">Planner</h2>
        <p class="section-helper text-muted">Prioritized refactor plan and quick wins.</p>
      </div>
      <div class="overview-section">
        <h2 class="page-section-title section-title-caps">Refactor plan</h2>
        <div class="empty-state empty-state-contextual">
          Refactor planner is not available yet for the React analyzer.
        </div>
      </div>
    </div>
  `;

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
    window.__MODULENS_SNAPSHOT__ = ${JSON.stringify(snapshot).replace(/<\/script>/gi, "<\\/script>")};
    window.__SNAPSHOT_HISTORY__ = ${JSON.stringify(snapshotHistory).replace(/<\/script>/gi, "<\\/script>")};
    window.__SNAPSHOT_COMPARISONS__ = ${JSON.stringify(snapshotComparisons).replace(/<\/script>/gi, "<\\/script>")};
    window.__REPORT_COMPONENT_DETAILS__ = ${JSON.stringify(snapshot.componentDetailsMap ?? {}).replace(/<\/script>/gi, "<\\/script>")};
    window.__RULES_BY_ID__ = ${JSON.stringify(Object.fromEntries(RULES_REGISTRY.map((r) => [r.id, r]))).replace(/<\/script>/gi, "<\\/script>")};
    window.__RULE_VIOLATION_COUNTS__ = ${JSON.stringify(ruleViolationCounts).replace(/<\/script>/gi, "<\\/script>")};
    window.__RULE_TO_AFFECTED__ = ${JSON.stringify(ruleToAffectedComponents).replace(/<\/script>/gi, "<\\/script>")};
    window.__TRANSLATIONS__ = ${JSON.stringify(t).replace(/<\/script>/gi, "<\\/script>")};
  </script>
  <script>
${REPORT_CLIENT_SCRIPT_LITE}
  </script>
</body>
</html>`;
}

