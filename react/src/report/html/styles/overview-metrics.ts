/**
 * Embedded CSS fragment for HTML report.
 *
 * Kept minimal for the React report.
 */
export const REPORT_STYLES_OVERVIEW_METRICS = `
.table-wrap {
  overflow-x: auto;
  border-radius: var(--radius-lg);
  background: var(--color-surface-elevated);
  box-shadow: 0 1px 3px rgba(0,0,0,0.12);
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}
th, td {
  padding: 14px 20px;
  text-align: left;
  border-bottom: 1px solid var(--color-border);
}
th {
  background: rgba(255,255,255,0.02);
  font-weight: 600;
  color: var(--color-text-muted);
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
tr:last-child td { border-bottom: none; }
tr:hover td { background: var(--color-surface-hover); }
td.path { font-family: var(--font-mono); font-size: 12px; color: var(--color-text-muted); max-width: 520px; overflow: hidden; text-overflow: ellipsis; }
td.severity { font-weight: 600; }
td.severity.critical { color: var(--color-critical); }
td.severity.high { color: var(--color-high); }
td.severity.warning { color: var(--color-warning); }

.risk-badge {
  display: inline-block;
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
}
.risk-badge.critical { background: var(--color-critical); color: #fff; }
.risk-badge.high { background: var(--color-high); color: #fff; }
.risk-badge.medium { background: var(--color-warning); color: #000; }
.risk-badge.low { background: var(--color-success); color: #fff; }

.badge {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
}
.badge.critical { background: var(--severity-critical-bg); color: var(--severity-critical-fg); }
.badge.high { background: var(--severity-high-bg); color: var(--severity-high-fg); }
.badge.warning { background: var(--severity-warning-bg); color: var(--severity-warning-fg); }
.badge.low { background: var(--severity-low-bg); color: var(--severity-low-fg); }

/* Components search row + compare filter helpers (Angular parity) */
.components-search-wrap .components-search-input::placeholder {
  color: var(--color-text-muted);
}
.components-search-clear {
  flex: 0 0 auto;
  padding: 8px 12px;
  font-size: 13px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  background: var(--color-surface);
  color: var(--color-text-secondary);
  cursor: pointer;
}
.components-search-clear:hover {
  color: var(--color-text);
  border-color: var(--color-text-muted);
}
.components-search-clear:focus-visible {
  outline: 2px solid var(--color-accent, #3b82f6);
  outline-offset: 2px;
}
.components-search-helper {
  margin: 0;
  font-size: 12px;
  line-height: 1.45;
  max-width: 52rem;
}
.components-search-match-count {
  margin: 0;
  font-size: 12px;
  font-weight: 500;
  color: var(--color-text-secondary);
}
.components-search-match-count:empty {
  display: none;
}
.components-compare-filter-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 160px;
}
.components-compare-filter-wrap select:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.components-compare-filter-helper {
  margin: 0;
  font-size: 11px;
  max-width: 22rem;
}
`;

