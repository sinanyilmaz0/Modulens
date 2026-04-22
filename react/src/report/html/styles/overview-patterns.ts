/**
 * Embedded CSS fragment for HTML report.
 *
 * Kept minimal for the React report.
 */
export const REPORT_STYLES_OVERVIEW_PATTERNS = `
.dashboard-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 16px;
  margin-bottom: 32px;
}
.dashboard-card {
  background: var(--color-surface-elevated);
  border-radius: var(--radius-lg);
  padding: 20px;
  box-shadow: var(--shadow-card);
  transition: background 0.15s ease;
  border: 1px solid var(--color-border);
}
.dashboard-card:hover { background: var(--color-surface-hover); }
.dashboard-card .label {
  font-size: 11px;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-bottom: 6px;
}
.dashboard-card .value {
  font-size: 28px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.overview-action-link {
  display: inline-block;
  margin-top: 12px;
  font-size: 14px;
  font-weight: 500;
  color: var(--color-accent);
  text-decoration: none;
}
.overview-action-link:hover { text-decoration: underline; }
.empty-state {
  color: var(--color-text-muted);
  padding: 24px;
  text-align: center;
  border-radius: var(--radius-lg);
  background: var(--color-surface-elevated);
  border: 1px solid var(--color-border);
}
.empty-state-contextual { text-align: left; }
`;

