/**
 * Embedded CSS fragment for HTML report.
 */
export const REPORT_STYLES_TOKENS_AND_BASE = `

:root {
  --color-bg: #0f1419;
  --color-surface: #161b22;
  --color-surface-hover: #1f2937;
  --color-surface-elevated: #1c222d;
  --color-border: rgba(255,255,255,0.08);
  --color-border-strong: rgba(255,255,255,0.14);
  --color-text: #e6edf3;
  --color-text-muted: #8b949e;
  --color-text-secondary: #b1bac4;
  --color-accent: #3b82f6;
  --color-success: #22c55e;
  --color-warning: #f59e0b;
  --color-high: #f97316;
  --color-critical: #ef4444;
  --color-bg-muted: #1e2636;
  --color-accent-muted: rgba(59,130,246,0.15);
  --font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif;
  --font-mono: ui-monospace, "Cascadia Mono", "SF Mono", Menlo, Consolas, monospace;
  --radius: 8px;
  --radius-lg: 12px;
  --shadow: 0 1px 3px rgba(0,0,0,0.12);
  --shadow-card: 0 1px 3px rgba(0,0,0,0.12);
  --sidebar-width: 200px;
  --spacing-section: 48px;
  --spacing-card: 24px;

  /* Severity design tokens */
  --severity-critical-fg: #fecaca;
  --severity-critical-bg: rgba(239, 68, 68, 0.16);
  --severity-critical-row-border: #dc2626;
  --severity-critical-row-bg: linear-gradient(90deg, rgba(220, 38, 38, 0.06) 0%, transparent 100%);
  --severity-critical-row-bg-hover: linear-gradient(90deg, rgba(220, 38, 38, 0.1) 0%, var(--color-surface-hover) 100%);

  --severity-high-fg: #fed7aa;
  --severity-high-bg: rgba(234, 88, 12, 0.16);
  --severity-high-row-border: #ea580c;
  --severity-high-row-bg: linear-gradient(90deg, rgba(234, 88, 12, 0.04) 0%, transparent 100%);
  --severity-high-row-bg-hover: linear-gradient(90deg, rgba(234, 88, 12, 0.08) 0%, var(--color-surface-hover) 100%);

  --severity-warning-fg: #fcd34d;
  --severity-warning-bg: rgba(245, 158, 11, 0.18);
  --severity-warning-row-border: rgba(255, 255, 255, 0.2);
  --severity-warning-row-bg: transparent;
  --severity-warning-row-bg-hover: var(--color-surface-hover);

  /* LOW: calm teal/cyan, clearly distinct but not too loud */
  --severity-low-fg: #a5f3fc;
  --severity-low-bg: rgba(34, 211, 238, 0.18);
  --severity-low-row-border: rgba(34, 211, 238, 0.7);
  --severity-low-row-bg: linear-gradient(90deg, rgba(34, 211, 238, 0.05) 0%, transparent 100%);
  --severity-low-row-bg-hover: linear-gradient(90deg, rgba(34, 211, 238, 0.1) 0%, var(--color-surface-hover) 100%);
}

* { box-sizing: border-box; }
body {
  margin: 0;
  padding: 0;
  font-family: var(--font-sans);
  font-size: 15px;
  line-height: 1.6;
  color: var(--color-text);
  background: var(--color-bg);
  min-height: 100vh;
}

/* Generic button system (used across pages) */
.btn-primary,
.btn-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-family: inherit;
  font-weight: 500;
  border-radius: 6px;
  cursor: pointer;
  text-decoration: none;
  border: 1px solid transparent;
  transition: background 0.15s, border-color 0.15s, color 0.15s, opacity 0.15s;
}
.btn-primary {
  background: var(--color-accent);
  color: #fff;
  border-color: rgba(59, 130, 246, 0.35);
}
.btn-primary:hover {
  background: rgba(59, 130, 246, 0.9);
}
.btn-primary:active { opacity: 0.95; }
.btn-primary:disabled,
.btn-primary[aria-disabled="true"] { opacity: 0.55; cursor: not-allowed; }

.btn-secondary {
  background: var(--color-surface-elevated);
  color: var(--color-text);
  border-color: var(--color-border);
}
.btn-secondary:hover {
  background: var(--color-surface-hover);
  border-color: var(--color-border-strong);
}
.btn-secondary:active { opacity: 0.92; }
.btn-secondary:disabled,
.btn-secondary[aria-disabled="true"] { opacity: 0.55; cursor: not-allowed; }
.section-title-caps {
  font-size: 14px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--color-text-muted);
  margin: 0 0 16px 0;
}
.text-muted { color: var(--color-text-secondary); font-size: 14px; line-height: 1.5; }
.section-helper { font-size: 13px; color: var(--color-text-secondary); line-height: 1.55; margin: 0px 0 12px 0; }

/* Info tooltip */
.info-tooltip {
  display: inline-flex;
  align-items: center;
  margin-left: 4px;
  color: var(--color-text-muted);
  cursor: help;
  vertical-align: middle;
}
.info-tooltip:hover { color: var(--color-text-secondary); }
.info-tooltip svg { display: block; }

/* Dashboard layout */
.report-dashboard {
  display: flex;
  min-height: 100vh;
}
.sidebar {
  position: fixed;
  left: 0;
  top: 0;
  width: var(--sidebar-width);
  height: 100vh;
  background: var(--color-surface);
  box-shadow: 1px 0 0 0 var(--color-border);
  display: flex;
  flex-direction: column;
  z-index: 100;
}
.sidebar-brand {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  box-shadow: 0 1px 0 0 var(--color-border);
}
.sidebar-brand-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--color-text);
}
.sidebar-brand-subtitle {
  font-size: 11px;
  font-weight: 500;
  color: var(--color-text-muted);
  opacity: 0.9;
}
.sidebar-nav {
  flex: 1;
  padding: 16px 0;
  overflow-y: auto;
}
.sidebar-nav a {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 20px;
  color: var(--color-text-muted);
  text-decoration: none;
  font-size: 14px;
  transition: color 0.2s, background 0.2s;
  min-width: 0;
  overflow: hidden;
}
.sidebar-nav .nav-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}
.nav-icon {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  opacity: 0.8;
}
.sidebar-nav a.active .nav-icon { opacity: 1; color: inherit; }
.sidebar-nav a:hover {
  color: var(--color-text);
  background: var(--color-surface-hover);
}
.sidebar-nav a.active {
  color: var(--color-accent);
  background: var(--color-accent-muted);
  border-left: 3px solid var(--color-accent);
  padding-left: 17px;
}
.sidebar-nav-group { margin-bottom: 12px; }
.sidebar-nav-group-reference {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--color-border);
}
.sidebar-nav-group-label {
  padding: 8px 20px 4px;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--color-text-muted);
  opacity: 0.8;
}
.main {
  margin-left: var(--sidebar-width);
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.top-bar {
  position: sticky;
  top: 0;
  z-index: 50;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 16px 24px;
  background: var(--color-bg);
  box-shadow: 0 1px 0 0 var(--color-border);
}
.top-bar-left {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 16px;
}
.page-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--color-text);
  margin: 0;
}
.workspace-meta {
  font-size: 13px;
  color: var(--color-text-muted);
}
.top-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}
.export-btn {
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 500;
  background: var(--color-surface);
  border: none;
  border-radius: 8px;
  color: var(--color-text);
  cursor: pointer;
  transition: background 0.15s;
  box-shadow: var(--shadow);
}
.export-btn:hover {
  background: var(--color-surface-hover);
}
.content {
  flex: 1;
  min-height: 0;
  padding: 32px;
  overflow-y: auto;
  overflow-x: hidden;
}
.dashboard-page {
  display: none;
  max-width: 1200px;
  margin: 0 auto;
}
.dashboard-page.active {
  display: block;
}
.page-section-title {
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--color-text-muted);
  margin: 0 0 20px 0;
}
.overview-section {
  margin-bottom: var(--spacing-section);
}
.overview-section:last-child { margin-bottom: 0; }
`;

