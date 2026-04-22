/**
 * Embedded CSS fragment for HTML report.
 *
 * Kept minimal for the React report.
 */
export const REPORT_STYLES_DASHBOARD_LAYOUT = `

/* Cards / surfaces */
.card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-card);
}
.dashboard-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 14px;
}
.dashboard-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: 14px 16px;
}
.dashboard-card .label { font-size: 12px; color: var(--color-text-muted); text-transform: uppercase; letter-spacing: 0.06em; }
.dashboard-card .value { font-size: 22px; font-weight: 650; color: var(--color-text); margin-top: 6px; }

.empty-state {
  padding: 18px;
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-lg);
  background: var(--color-surface-elevated);
  color: var(--color-text-secondary);
}
.empty-state-contextual { margin-top: 6px; }

/* Links / buttons */
.overview-action-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-right: 10px;
  color: var(--color-accent);
  text-decoration: none;
  font-weight: 500;
}
.overview-action-link:hover { text-decoration: underline; }

button {
  font-family: var(--font-sans);
}

/* Badges (severity) */
.badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 650;
  border: 1px solid var(--color-border);
  background: var(--color-bg-muted);
  color: var(--color-text);
}
.badge.critical { background: var(--severity-critical-bg); color: var(--severity-critical-fg); border-color: var(--severity-critical-row-border); }
.badge.high { background: var(--severity-high-bg); color: var(--severity-high-fg); border-color: var(--severity-high-row-border); }
.badge.warning { background: var(--severity-warning-bg); color: var(--severity-warning-fg); border-color: rgba(245, 158, 11, 0.5); }
.badge.none { background: rgba(34, 197, 94, 0.12); color: #bbf7d0; border-color: rgba(34, 197, 94, 0.35); }

/* Components Explorer */
.components-page-header {
  margin-bottom: 24px;
}
.components-page-header .page-section-title {
  margin-bottom: 4px;
}

.components-compare-entry {
  margin-bottom: 12px;
}
.components-compare-entry-btn {
  padding: 8px 14px;
  font-size: 12px;
  font-weight: 500;
  color: var(--color-accent);
  background: transparent;
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-md);
  cursor: pointer;
}
.components-compare-entry-btn:hover {
  border-color: var(--color-accent);
  background: var(--color-surface-hover);
}
.components-compare-entry-btn[hidden] {
  display: none !important;
}

/* Overview compare panel (Angular parity) */
.overview-compare-panel {
  margin-bottom: 20px;
  padding: 16px 18px;
  border-radius: var(--radius-lg);
  background: var(--color-surface-elevated);
  border: 1px solid var(--color-border);
  border-left: 3px solid var(--color-accent);
}
.overview-compare-inner { margin-top: 8px; }
.overview-compare-idle { margin: 0; }
.overview-compare-cta-btn {
  padding: 10px 16px;
  font-size: 13px;
  font-weight: 600;
  color: var(--color-accent);
  background: transparent;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  cursor: pointer;
}
.overview-compare-cta-btn:hover {
  background: var(--color-surface-hover);
  border-color: var(--color-accent);
}
.overview-compare-active[hidden] { display: none !important; }
.overview-compare-baseline { margin: 0 0 8px 0; font-size: 13px; }
.overview-compare-summary { margin: 0 0 8px 0; font-size: 13px; line-height: 1.45; }
.overview-compare-summary-trigger {
  cursor: pointer;
  border-radius: var(--radius-sm);
  padding: 2px 0;
  transition: color 0.15s ease, background 0.15s ease;
}
.overview-compare-summary-trigger:hover { color: var(--color-accent); }
.overview-compare-summary-trigger:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
}
.overview-compare-top-area { margin: 0 0 12px 0; font-size: 12px; }
.overview-compare-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}
.overview-compare-details-btn {
  padding: 8px 14px;
  font-size: 12px;
  font-weight: 600;
  border-radius: var(--radius-md);
  cursor: pointer;
  border: 1px solid var(--color-accent);
  background: rgba(59, 130, 246, 0.12);
  color: var(--color-accent);
}
.overview-compare-details-btn:hover { background: rgba(59, 130, 246, 0.2); }
.overview-compare-change-btn,
.overview-compare-clear-btn {
  padding: 8px 14px;
  font-size: 12px;
  border-radius: var(--radius-md);
  cursor: pointer;
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
}
.overview-compare-change-btn:hover,
.overview-compare-clear-btn:hover { background: var(--color-surface-hover); }

.components-explorer-baseline-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px 16px;
  margin-bottom: 16px;
  padding: 14px 16px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  border-left: 3px solid var(--color-accent);
  background: var(--color-surface-elevated);
  font-size: 12px;
  color: var(--color-text-secondary);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.04) inset;
}
.components-explorer-baseline-bar--active {
  border-color: rgba(129, 140, 248, 0.35);
  box-shadow:
    0 0 0 1px rgba(129, 140, 248, 0.12),
    0 1px 0 rgba(255, 255, 255, 0.04) inset;
}
.components-explorer-baseline-bar[hidden] {
  display: none !important;
}
.components-explorer-baseline-main {
  flex: 1;
  min-width: min(200px, 100%);
}
.components-explorer-baseline-line {
  margin: 0 0 6px 0;
  line-height: 1.5;
  word-wrap: break-word;
  overflow-wrap: anywhere;
}
.components-explorer-baseline-project-line {
  font-weight: 600;
  color: var(--color-text);
  font-size: 14px;
  letter-spacing: -0.01em;
}
.components-explorer-baseline-summary-line {
  margin: 8px 0 0 0;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.components-explorer-baseline-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  flex-shrink: 0;
  max-width: 100%;
}
.components-explorer-baseline-text {
  margin: 0;
  flex: 1;
  min-width: 180px;
  line-height: 1.45;
}
.components-baseline-clear-btn,
.components-baseline-action-btn {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 600;
  padding: 6px 12px;
  color: var(--color-accent);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  cursor: pointer;
  white-space: nowrap;
}
@media (max-width: 520px) {
  .components-explorer-baseline-bar {
    flex-direction: column;
    align-items: stretch;
  }
  .components-explorer-baseline-actions {
    justify-content: flex-start;
  }
}
.components-baseline-action-btn:hover,
.components-baseline-clear-btn:hover {
  background: var(--color-surface-hover);
  border-color: var(--color-accent);
}
.components-baseline-clear-btn[hidden] {
  display: none !important;
}

.components-explorer-filters {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-bottom: 20px;
  padding: 18px 20px;
  background: var(--color-surface-elevated);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
}
.components-explorer-filters-primary {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.components-search-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
}
.components-search-wrap {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  width: 100%;
}
.components-search-wrap .components-search-input {
  flex: 1 1 200px;
  width: 100%;
  max-width: 420px;
  padding: 10px 14px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 14px;
}
.components-explorer-filters-row {
  display: flex;
  gap: 20px;
  flex-wrap: wrap;
  align-items: center;
}
.components-explorer-filters-secondary {
  display: flex;
  gap: 20px;
  flex-wrap: wrap;
  align-items: center;
  padding-top: 14px;
  border-top: 1px solid var(--color-border);
  color: var(--color-text-secondary);
}
.components-show-healthy-wrap {
  white-space: nowrap;
}
.components-explorer-filters label {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--color-text-secondary);
  font-size: 13px;
}
.components-explorer-filters select {
  padding: 6px 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 13px;
  cursor: pointer;
}
.components-sort-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: flex-start;
}
.components-sort-label {
  display: flex;
  align-items: center;
  gap: 8px;
}
.components-sort-helper {
  margin: 0;
  font-size: 12px;
  line-height: 1.45;
  max-width: 28rem;
}

/* Components list + pagination (Angular parity selectors) */
.components-active-filters {
  display: none;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  margin-bottom: 14px;
  padding: 10px 14px;
  background: var(--color-surface-elevated);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
}
.components-summary-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  padding: 12px 14px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  background: var(--color-surface-elevated);
  margin-bottom: 12px;
}
.components-summary-primary {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text);
}
.components-summary-secondary {
  font-size: 12px;
  color: var(--color-text-secondary);
  line-height: 1.5;
}
.component-explorer-list {
  display: flex;
  flex-direction: column;
  gap: 0;
}
.component-explorer-row {
  display: grid;
  grid-template-columns: minmax(200px, 1.4fr) minmax(100px, 0.8fr) minmax(120px, 1fr) minmax(80px, auto);
  align-items: center;
  gap: 12px 20px;
  padding: 12px 18px;
  border-bottom: 1px solid var(--color-border);
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
  border-left: 4px solid transparent;
}
.component-explorer-row:nth-child(odd) {
  background: rgba(255, 255, 255, 0.01);
}
.component-explorer-row:hover {
  background: var(--color-surface-hover) !important;
}
.component-explorer-row:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: -2px;
}
.component-explorer-row.severity-critical {
  border-left-color: var(--severity-critical-row-border);
  background: var(--severity-critical-row-bg) !important;
}
.component-explorer-row.severity-critical:hover {
  background: var(--severity-critical-row-bg-hover) !important;
}
.component-explorer-row.severity-high {
  border-left-color: var(--severity-high-row-border);
  background: var(--severity-high-row-bg) !important;
}
.component-explorer-row.severity-high:hover {
  background: var(--severity-high-row-bg-hover) !important;
}
.component-explorer-row.severity-warning {
  border-left-color: var(--severity-warning-row-border);
}
.component-explorer-row.severity-low {
  border-left-color: var(--severity-low-row-border);
  background: var(--severity-low-row-bg) !important;
}
.component-explorer-row.severity-low:hover {
  background: var(--severity-low-row-bg-hover) !important;
}
.comp-row-primary {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.comp-row-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--color-text);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.35;
  flex: 1;
  min-width: 0;
}
.comp-row-smell {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 8px;
  min-width: 0;
}
.comp-row-summary {
  display: flex;
  flex-direction: column;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 4px 10px;
  min-width: 0;
}
.component-explorer-action {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
  font-size: 13px;
  color: var(--color-text-secondary);
  line-height: 1.4;
  opacity: 0.95;
}
.comp-row-action {
  flex-shrink: 0;
}
.component-explorer-view-btn {
  padding: 5px 11px;
  font-size: 12px;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, color 0.15s;
}
.component-explorer-row:hover .component-explorer-view-btn {
  color: var(--color-text-secondary);
}
.component-explorer-view-btn:hover {
  background: var(--color-surface-hover);
  border-color: var(--color-border-strong);
  color: var(--color-text);
}
.component-explorer-view-btn:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
}

.components-pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 16px;
  flex-wrap: wrap;
}
.pagination-btn {
  padding: 6px 12px;
  font-size: 13px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  background: var(--color-surface);
  color: var(--color-text);
  cursor: pointer;
}
.pagination-btn:hover:not(:disabled) {
  background: var(--color-surface-hover);
}
.pagination-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.pagination-pages {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--color-text-muted);
  font-size: 13px;
}

/* Rules page */
.rules-category-title {
  margin: 0 0 12px 0;
  font-size: 13px;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.rules-category-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 12px;
}
.rule-card-compact {
  padding: 12px 14px;
  cursor: pointer;
}
.rule-card-compact:hover { background: var(--color-surface-hover); }
.rule-card-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.rule-card-title { font-weight: 650; color: var(--color-text); }
.rule-card-meta { font-size: 13px; margin-top: 6px; }

/* Detail modal / drawer */
/* Detail modal styles live in structure-and-modal.ts for Angular parity. */

/* Snapshot compare modal */
.snapshot-compare-modal {
  position: fixed;
  inset: 0;
  z-index: 1002;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}
.snapshot-compare-modal[hidden] { display: none !important; }
.snapshot-compare-modal-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(4px);
  cursor: pointer;
}
.snapshot-compare-modal-panel {
  position: relative;
  width: 100%;
  max-width: min(480px, 94vw);
  max-height: min(420px, 85vh);
  overflow: auto;
  background: var(--color-surface-elevated);
  border-radius: 12px;
  border: 1px solid var(--color-border);
  box-shadow:
    0 0 0 1px rgba(255, 255, 255, 0.04) inset,
    0 32px 64px -12px rgba(0, 0, 0, 0.45);
  padding: 22px 24px;
}
.snapshot-compare-modal-title { font-size: 17px; font-weight: 600; letter-spacing: -0.02em; margin: 0 0 8px 0; color: var(--color-text); }
.snapshot-compare-modal-helper { font-size: 13px; margin: 0 0 14px 0; line-height: 1.5; }
.snapshot-compare-list { display: flex; flex-direction: column; gap: 6px; margin-bottom: 14px; }
.snapshot-compare-row {
  display: block;
  width: 100%;
  text-align: left;
  padding: 10px 12px;
  font-size: 13px;
  line-height: 1.45;
  color: var(--color-text);
  background: var(--color-surface-elevated);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s;
}
.snapshot-compare-row:hover { background: var(--color-surface-hover); border-color: var(--color-accent); }
.snapshot-compare-row:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.snapshot-compare-empty { font-size: 13px; color: var(--color-text-muted); padding: 12px 0; }
.snapshot-compare-modal-actions { display: flex; justify-content: flex-end; }
.snapshot-compare-modal-close-btn {
  padding: 8px 16px;
  font-size: 13px;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border);
  background: var(--color-surface-elevated);
  color: var(--color-text);
  cursor: pointer;
}
.snapshot-compare-modal-close-btn:hover { background: var(--color-surface-hover); }

/* Overview — baseline vs current detail modal */
.overview-compare-detail-modal {
  position: fixed;
  inset: 0;
  z-index: 1003;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}
.overview-compare-detail-modal[hidden] {
  display: none !important;
}
.overview-compare-detail-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(4px);
  cursor: pointer;
}
.overview-compare-detail-panel {
  position: relative;
  width: 100%;
  max-width: min(720px, 96vw);
  max-height: min(88vh, 900px);
  display: flex;
  flex-direction: column;
  background: var(--color-surface-elevated);
  border-radius: 12px;
  border: 1px solid var(--color-border);
  box-shadow:
    0 0 0 1px rgba(255, 255, 255, 0.04) inset,
    0 32px 64px -12px rgba(0, 0, 0, 0.45);
  overflow: hidden;
}
.overview-compare-detail-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 20px 12px 22px;
  border-bottom: 1px solid var(--color-border);
  flex-shrink: 0;
}
.overview-compare-detail-title {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--color-text);
  line-height: 1.3;
}
.overview-compare-detail-dismiss {
  flex-shrink: 0;
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: 26px;
  line-height: 1;
  padding: 0 4px;
  cursor: pointer;
  border-radius: var(--radius-sm);
}
.overview-compare-detail-dismiss:hover {
  color: var(--color-text);
  background: var(--color-surface-hover);
}
.overview-compare-detail-body {
  padding: 16px 22px 20px;
  overflow-y: auto;
  flex: 1;
  min-height: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--color-text-secondary);
}
.overview-compare-detail-footer {
  flex-shrink: 0;
  padding: 12px 22px 18px;
  border-top: 1px solid var(--color-border);
  display: flex;
  justify-content: flex-end;
}
.overview-compare-detail-close-btn {
  padding: 8px 16px;
  font-size: 13px;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border);
  background: var(--color-surface-elevated);
  color: var(--color-text);
  cursor: pointer;
}
.overview-compare-detail-close-btn:hover {
  background: var(--color-surface-hover);
}
.overview-compare-detail-section {
  margin-bottom: 20px;
}
.overview-compare-detail-section:last-child {
  margin-bottom: 0;
}
`;

