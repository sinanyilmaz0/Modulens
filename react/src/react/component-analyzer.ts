import * as fs from "fs";
import * as path from "path";
import ts from "typescript";

export interface ComponentFinding {
  ruleId: string;
  severity: "info" | "warning" | "high" | "critical";
  message: string;
}

export interface AnalyzedComponent {
  filePath: string;
  exportName?: string;
  kind: "function" | "class" | "unknown";
  usesJSX: boolean;
  hooksUsed: string[];
  lineCount: number;
  importCount: number;
  findings: ComponentFinding[];
}

const KNOWN_HOOKS = new Set<string>([
  "useEffect",
  "useMemo",
  "useCallback",
  "useContext",
  "useReducer",
  "useState",
  "useRef",
  "useLayoutEffect",
  "useImperativeHandle",
  "useDeferredValue",
  "useTransition",
  "useId",
  "useSyncExternalStore",
]);

type DataClientSignal = "fetch" | "axios" | "graphql" | "react-query" | "swr";

interface ReactAstMetrics {
  useEffectCount: number;
  effectWithoutDepsCount: number;
  asyncEffectCount: number;
  effectWithTimerSignalNoCleanupCount: number;
  effectWithListenerSignalNoCleanupCount: number;
  effectWithSubscriptionSignalNoCleanupCount: number;
  effectHasStateUpdateSignalsCount: number;

  jsxElementCount: number;
  jsxMaxDepth: number;
  jsxInlineFunctionPropCount: number;
  jsxInlineObjectPropCount: number;
  mapMissingKeyCount: number;
  conditionalExpressionMaxDepth: number;

  handlerLikeFunctionCount: number;
  relativeImportCount: number;
  relativeImportMaxDepth: number;
  barrelImportCount: number;

  routerImportSignal: boolean;
  dataClientSignals: Set<DataClientSignal>;
  propsDotInJsxCount: number;
  jsxSpreadPropsCount: number;
}

function scriptKindForFile(filePath: string): ts.ScriptKind {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".tsx") return ts.ScriptKind.TSX;
  if (ext === ".jsx") return ts.ScriptKind.JSX;
  if (ext === ".ts") return ts.ScriptKind.TS;
  if (ext === ".js") return ts.ScriptKind.JS;
  return ts.ScriptKind.Unknown;
}

function discoverExportName(content: string): string | undefined {
  const m1 = content.match(/\bexport\s+function\s+([A-Za-z0-9_]+)\b/);
  if (m1?.[1]) return m1[1];
  const m2 = content.match(/\bexport\s+const\s+([A-Za-z0-9_]+)\b/);
  if (m2?.[1]) return m2[1];
  const m3 = content.match(/\bexport\s+default\s+function\s+([A-Za-z0-9_]+)\b/);
  if (m3?.[1]) return m3[1];
  return undefined;
}

function inferKindFromAst(sf: ts.SourceFile): "function" | "class" | "unknown" {
  for (const stmt of sf.statements) {
    if (
      ts.isFunctionDeclaration(stmt) &&
      stmt.name &&
      stmt.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    ) {
      return "function";
    }
    if (
      ts.isClassDeclaration(stmt) &&
      stmt.name &&
      stmt.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    ) {
      return "class";
    }
    if (
      ts.isVariableStatement(stmt) &&
      stmt.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    ) {
      return "function";
    }
  }
  return "unknown";
}

function usesJsxFromAst(sf: ts.SourceFile): boolean {
  let found = false;
  const visit = (n: ts.Node): void => {
    if (
      ts.isJsxElement(n) ||
      ts.isJsxSelfClosingElement(n) ||
      ts.isJsxFragment(n)
    ) {
      found = true;
      return;
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return found;
}

function extractHooksUsedFromAst(sf: ts.SourceFile): string[] {
  const found = new Set<string>();
  const visit = (n: ts.Node): void => {
    if (ts.isCallExpression(n)) {
      const expr = n.expression;
      if (ts.isIdentifier(expr)) {
        const name = expr.text;
        if (KNOWN_HOOKS.has(name)) found.add(name);
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return [...found].sort();
}

function computeRelativeImportDepth(spec: string): number {
  // e.g. "../../x" => depth 2, "./x" => depth 0
  if (!spec.startsWith(".")) return 0;
  const parts = spec.split("/");
  let depth = 0;
  for (const p of parts) {
    if (p === "..") depth += 1;
    else break;
  }
  return depth;
}

function isHandlerLikeName(name: string): boolean {
  return /^on[A-Z]/.test(name) || /^handle[A-Z]/.test(name);
}

function jsxAttributesHaveKey(attrs: readonly ts.JsxAttributeLike[]): boolean {
  for (const a of attrs) {
    if (ts.isJsxAttribute(a)) {
      const n = a.name;
      if (ts.isIdentifier(n) && n.text === "key") return true;
    }
  }
  return false;
}

function computeConditionalExpressionMaxDepth(sf: ts.SourceFile): number {
  let maxDepth = 0;
  const visit = (n: ts.Node, depth: number): void => {
    if (ts.isConditionalExpression(n)) {
      const next = depth + 1;
      if (next > maxDepth) maxDepth = next;
      visit(n.whenTrue, next);
      visit(n.whenFalse, next);
      visit(n.condition, next);
      return;
    }
    ts.forEachChild(n, (c) => visit(c, depth));
  };
  visit(sf, 0);
  return maxDepth;
}

function analyzeReactAstMetrics(sf: ts.SourceFile): ReactAstMetrics {
  const metrics: ReactAstMetrics = {
    useEffectCount: 0,
    effectWithoutDepsCount: 0,
    asyncEffectCount: 0,
    effectWithTimerSignalNoCleanupCount: 0,
    effectWithListenerSignalNoCleanupCount: 0,
    effectWithSubscriptionSignalNoCleanupCount: 0,
    effectHasStateUpdateSignalsCount: 0,

    jsxElementCount: 0,
    jsxMaxDepth: 0,
    jsxInlineFunctionPropCount: 0,
    jsxInlineObjectPropCount: 0,
    mapMissingKeyCount: 0,
    conditionalExpressionMaxDepth: 0,

    handlerLikeFunctionCount: 0,
    relativeImportCount: 0,
    relativeImportMaxDepth: 0,
    barrelImportCount: 0,

    routerImportSignal: false,
    dataClientSignals: new Set<DataClientSignal>(),
    propsDotInJsxCount: 0,
    jsxSpreadPropsCount: 0,
  };

  const addDataClientSignalFromModule = (m: string): void => {
    const s = m.toLowerCase();
    if (s === "axios") metrics.dataClientSignals.add("axios");
    if (s.includes("@apollo") || s.includes("graphql")) metrics.dataClientSignals.add("graphql");
    if (s.includes("react-query") || s.includes("@tanstack/react-query")) metrics.dataClientSignals.add("react-query");
    if (s === "swr") metrics.dataClientSignals.add("swr");
    if (s.includes("react-router")) metrics.routerImportSignal = true;
  };

  for (const stmt of sf.statements) {
    if (ts.isImportDeclaration(stmt)) {
      const spec = stmt.moduleSpecifier;
      if (ts.isStringLiteral(spec)) {
        addDataClientSignalFromModule(spec.text);
        const depth = computeRelativeImportDepth(spec.text);
        if (spec.text.startsWith(".")) {
          metrics.relativeImportCount += 1;
          metrics.relativeImportMaxDepth = Math.max(metrics.relativeImportMaxDepth, depth);
        }
        if (/\/index$/.test(spec.text) || spec.text.endsWith("/")) {
          metrics.barrelImportCount += 1;
        }
      }
    }
  }

  const conditionalDepth = computeConditionalExpressionMaxDepth(sf);
  metrics.conditionalExpressionMaxDepth = conditionalDepth;

  const visit = (n: ts.Node, jsxDepth: number, inJsxExpression: boolean): void => {
    if (ts.isFunctionDeclaration(n) && n.name?.text && isHandlerLikeName(n.name.text)) {
      metrics.handlerLikeFunctionCount += 1;
    }
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && isHandlerLikeName(n.name.text)) {
      if (n.initializer && (ts.isArrowFunction(n.initializer) || ts.isFunctionExpression(n.initializer))) {
        metrics.handlerLikeFunctionCount += 1;
      }
    }

    if (ts.isCallExpression(n)) {
      if (ts.isIdentifier(n.expression) && n.expression.text === "fetch") {
        metrics.dataClientSignals.add("fetch");
      }
      if (ts.isIdentifier(n.expression) && n.expression.text === "useEffect") {
        metrics.useEffectCount += 1;
        const args = n.arguments;
        if (args.length < 2) metrics.effectWithoutDepsCount += 1;

        const cb = args[0];
        if (cb && (ts.isArrowFunction(cb) || ts.isFunctionExpression(cb))) {
          if (cb.modifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword)) {
            metrics.asyncEffectCount += 1;
          }

          // Heuristic: if effect body has timer/listener/subscription signals but does not return a cleanup function.
          let hasTimerSignal = false;
          let hasListenerSignal = false;
          let hasSubscriptionSignal = false;
          let hasStateUpdateSignal = false;
          let returnsCleanup = false;

          const visitEffectBody = (en: ts.Node): void => {
            if (ts.isReturnStatement(en) && en.expression) {
              if (ts.isArrowFunction(en.expression) || ts.isFunctionExpression(en.expression)) {
                returnsCleanup = true;
                return;
              }
            }
            if (ts.isCallExpression(en)) {
              const expr = en.expression;
              if (ts.isIdentifier(expr)) {
                const nm = expr.text;
                if (nm === "setTimeout" || nm === "setInterval") hasTimerSignal = true;
                if (nm === "addEventListener") hasListenerSignal = true;
                if (/^set[A-Z]/.test(nm)) hasStateUpdateSignal = true;
              }
              if (ts.isPropertyAccessExpression(expr)) {
                const nm = expr.name.text;
                if (nm === "addEventListener") hasListenerSignal = true;
                if (nm === "subscribe") hasSubscriptionSignal = true;
                if (/^set[A-Z]/.test(nm)) hasStateUpdateSignal = true;
              }
            }
            ts.forEachChild(en, visitEffectBody);
          };

          if (ts.isBlock(cb.body)) {
            visitEffectBody(cb.body);
          } else {
            // Expression-bodied effect: cannot return cleanup function in this form.
            visitEffectBody(cb.body);
          }

          if (hasStateUpdateSignal) metrics.effectHasStateUpdateSignalsCount += 1;

          if (!returnsCleanup) {
            if (hasTimerSignal) metrics.effectWithTimerSignalNoCleanupCount += 1;
            if (hasListenerSignal) metrics.effectWithListenerSignalNoCleanupCount += 1;
            if (hasSubscriptionSignal) metrics.effectWithSubscriptionSignalNoCleanupCount += 1;
          }
        }
      }

      // map(...) used for list rendering; try to detect missing key when returning JSX.
      const expr = n.expression;
      if (ts.isPropertyAccessExpression(expr) && expr.name.text === "map") {
        const cb = n.arguments[0];
        if (cb && (ts.isArrowFunction(cb) || ts.isFunctionExpression(cb))) {
          const body = cb.body;
          let returnedJsx: ts.JsxElement | ts.JsxSelfClosingElement | ts.JsxFragment | undefined;
          if (ts.isJsxElement(body) || ts.isJsxSelfClosingElement(body) || ts.isJsxFragment(body)) {
            returnedJsx = body;
          } else if (ts.isBlock(body)) {
            for (const st of body.statements) {
              if (ts.isReturnStatement(st) && st.expression) {
                const e = st.expression;
                if (ts.isJsxElement(e) || ts.isJsxSelfClosingElement(e) || ts.isJsxFragment(e)) {
                  returnedJsx = e;
                  break;
                }
              }
            }
          }
          if (returnedJsx) {
            if (ts.isJsxElement(returnedJsx)) {
              if (!jsxAttributesHaveKey(returnedJsx.openingElement.attributes.properties)) {
                metrics.mapMissingKeyCount += 1;
              }
            } else if (ts.isJsxSelfClosingElement(returnedJsx)) {
              if (!jsxAttributesHaveKey(returnedJsx.attributes.properties)) metrics.mapMissingKeyCount += 1;
            } else {
              // Fragment cannot have key in shorthand form; treat as missing.
              metrics.mapMissingKeyCount += 1;
            }
          }
        }
      }
    }

    // JSX metrics and inline prop heuristics
    if (ts.isJsxElement(n)) {
      metrics.jsxElementCount += 1;
      const nextDepth = jsxDepth + 1;
      metrics.jsxMaxDepth = Math.max(metrics.jsxMaxDepth, nextDepth);
      ts.forEachChild(n, (c) => visit(c, nextDepth, inJsxExpression));
      return;
    }
    if (ts.isJsxSelfClosingElement(n)) {
      metrics.jsxElementCount += 1;
      metrics.jsxMaxDepth = Math.max(metrics.jsxMaxDepth, jsxDepth + 1);
    }
    if (ts.isJsxFragment(n)) {
      metrics.jsxElementCount += 1;
      metrics.jsxMaxDepth = Math.max(metrics.jsxMaxDepth, jsxDepth + 1);
    }
    if (ts.isJsxAttribute(n) && n.initializer && ts.isJsxExpression(n.initializer) && n.initializer.expression) {
      const e = n.initializer.expression;
      if (ts.isArrowFunction(e) || ts.isFunctionExpression(e)) metrics.jsxInlineFunctionPropCount += 1;
      if (ts.isObjectLiteralExpression(e) || ts.isArrayLiteralExpression(e)) metrics.jsxInlineObjectPropCount += 1;
      if (ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.expression) && e.expression.text === "props") {
        metrics.propsDotInJsxCount += 1;
      }
    }
    if (ts.isJsxSpreadAttribute(n)) {
      metrics.jsxSpreadPropsCount += 1;
    }

    // Count props.* usage inside JSX expression containers.
    if (ts.isJsxExpression(n)) {
      ts.forEachChild(n, (c) => visit(c, jsxDepth, true));
      return;
    }
    if (inJsxExpression && ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === "props") {
      metrics.propsDotInJsxCount += 1;
    }

    ts.forEachChild(n, (c) => visit(c, jsxDepth, inJsxExpression));
  };

  visit(sf, 0, false);
  return metrics;
}

function computeFindings(args: {
  lineCount: number;
  importCount: number;
  hooksUsed: string[];
  metrics: ReactAstMetrics;
  dataClientSignalsCount: number;
}): ComponentFinding[] {
  const findings: ComponentFinding[] = [];
  const { lineCount, importCount, hooksUsed, metrics, dataClientSignalsCount } = args;

  if (lineCount >= 900) {
    findings.push({
      ruleId: "component-size",
      severity: "critical",
      message: `Very large file (${lineCount} lines). Consider splitting component/modules.`,
    });
  } else if (lineCount >= 500) {
    findings.push({
      ruleId: "component-size",
      severity: "high",
      message: `Large file (${lineCount} lines). Consider extracting subcomponents/hooks.`,
    });
  } else if (lineCount >= 300) {
    findings.push({
      ruleId: "component-size",
      severity: "warning",
      message: `Moderately large file (${lineCount} lines).`,
    });
  }

  if (importCount >= 60) {
    findings.push({
      ruleId: "dependency-fan-in",
      severity: "high",
      message: `Many imports (${importCount}). Consider simplifying dependencies.`,
    });
  } else if (importCount >= 35) {
    findings.push({
      ruleId: "dependency-fan-in",
      severity: "warning",
      message: `High import count (${importCount}).`,
    });
  }

  if (hooksUsed.includes("useEffect") && hooksUsed.length >= 6) {
    findings.push({
      ruleId: "hook-density",
      severity: "warning",
      message: `Many hooks used (${hooksUsed.length}). Consider extracting custom hooks.`,
    });
  }

  // Component/UI surface
  if (metrics.jsxElementCount >= 450 || metrics.jsxMaxDepth >= 12) {
    findings.push({
      ruleId: "high-jsx-size",
      severity: "high",
      message: `Very large JSX tree (${metrics.jsxElementCount} elements, max depth ${metrics.jsxMaxDepth}).`,
    });
  } else if (metrics.jsxElementCount >= 250 || metrics.jsxMaxDepth >= 9) {
    findings.push({
      ruleId: "high-jsx-size",
      severity: "warning",
      message: `Large JSX tree (${metrics.jsxElementCount} elements, max depth ${metrics.jsxMaxDepth}).`,
    });
  }

  if (metrics.handlerLikeFunctionCount >= 20) {
    findings.push({
      ruleId: "too-many-handlers",
      severity: "high",
      message: `Many handler-like functions (${metrics.handlerLikeFunctionCount}).`,
    });
  } else if (metrics.handlerLikeFunctionCount >= 12) {
    findings.push({
      ruleId: "too-many-handlers",
      severity: "warning",
      message: `High number of handler-like functions (${metrics.handlerLikeFunctionCount}).`,
    });
  }

  // Dependency management / boundaries
  if (metrics.relativeImportMaxDepth >= 5 || (metrics.relativeImportCount >= 12 && metrics.relativeImportMaxDepth >= 3)) {
    findings.push({
      ruleId: "deep-relative-imports",
      severity: "high",
      message: `Deep relative imports detected (max ../ depth ${metrics.relativeImportMaxDepth}, count ${metrics.relativeImportCount}).`,
    });
  } else if (metrics.relativeImportMaxDepth >= 4 || (metrics.relativeImportCount >= 8 && metrics.relativeImportMaxDepth >= 3)) {
    findings.push({
      ruleId: "deep-relative-imports",
      severity: "warning",
      message: `Relative imports are deep (max ../ depth ${metrics.relativeImportMaxDepth}, count ${metrics.relativeImportCount}).`,
    });
  }

  if (metrics.barrelImportCount >= 12) {
    findings.push({
      ruleId: "barrel-overuse",
      severity: "warning",
      message: `Many index/barrel-like imports (${metrics.barrelImportCount}).`,
    });
  } else if (metrics.barrelImportCount >= 8) {
    findings.push({
      ruleId: "barrel-overuse",
      severity: "info",
      message: `Several index/barrel-like imports (${metrics.barrelImportCount}).`,
    });
  }

  if (dataClientSignalsCount >= 3) {
    findings.push({
      ruleId: "multiple-data-clients",
      severity: "high",
      message: `Multiple data client patterns detected (${dataClientSignalsCount}). Consider consolidating.`,
    });
  } else if (dataClientSignalsCount >= 2) {
    findings.push({
      ruleId: "multiple-data-clients",
      severity: "warning",
      message: `Multiple data client patterns detected (${dataClientSignalsCount}).`,
    });
  }

  // Hooks / effects hygiene
  if (metrics.useEffectCount >= 6) {
    findings.push({
      ruleId: "multiple-useEffect",
      severity: "high",
      message: `Many useEffect hooks (${metrics.useEffectCount}).`,
    });
  } else if (metrics.useEffectCount >= 4) {
    findings.push({
      ruleId: "multiple-useEffect",
      severity: "warning",
      message: `Several useEffect hooks (${metrics.useEffectCount}).`,
    });
  }

  if (metrics.effectWithoutDepsCount >= 3) {
    findings.push({
      ruleId: "effect-without-deps",
      severity: "high",
      message: `useEffect without deps array (${metrics.effectWithoutDepsCount} occurrences).`,
    });
  } else if (metrics.effectWithoutDepsCount >= 1) {
    findings.push({
      ruleId: "effect-without-deps",
      severity: "warning",
      message: `useEffect without deps array (${metrics.effectWithoutDepsCount} occurrence).`,
    });
  }

  if (metrics.asyncEffectCount >= 1) {
    findings.push({
      ruleId: "async-effect",
      severity: "warning",
      message: `Async useEffect callback detected (${metrics.asyncEffectCount}).`,
    });
  }

  if (metrics.effectWithTimerSignalNoCleanupCount >= 1) {
    findings.push({
      ruleId: "timer-in-effect-without-cleanup",
      severity: "high",
      message: `Timer signal inside effect without cleanup (${metrics.effectWithTimerSignalNoCleanupCount}).`,
    });
  }
  if (metrics.effectWithListenerSignalNoCleanupCount >= 1) {
    findings.push({
      ruleId: "listener-in-effect-without-cleanup",
      severity: "high",
      message: `Listener signal inside effect without cleanup (${metrics.effectWithListenerSignalNoCleanupCount}).`,
    });
  }
  if (
    metrics.effectWithSubscriptionSignalNoCleanupCount >= 1 ||
    metrics.effectWithTimerSignalNoCleanupCount >= 1 ||
    metrics.effectWithListenerSignalNoCleanupCount >= 1
  ) {
    findings.push({
      ruleId: "effect-missing-cleanup-suspected",
      severity: metrics.effectWithSubscriptionSignalNoCleanupCount >= 1 ? "high" : "warning",
      message: `Effect has resource signals without cleanup (timers:${metrics.effectWithTimerSignalNoCleanupCount}, listeners:${metrics.effectWithListenerSignalNoCleanupCount}, subscriptions:${metrics.effectWithSubscriptionSignalNoCleanupCount}).`,
    });
  }

  if (metrics.effectHasStateUpdateSignalsCount >= 4) {
    findings.push({
      ruleId: "state-in-effect-loop-risk",
      severity: "warning",
      message: `Many effects contain state update signals (${metrics.effectHasStateUpdateSignalsCount}).`,
    });
  } else if (metrics.effectHasStateUpdateSignalsCount >= 2) {
    findings.push({
      ruleId: "state-in-effect-loop-risk",
      severity: "info",
      message: `Effects contain state update signals (${metrics.effectHasStateUpdateSignalsCount}).`,
    });
  }

  // Rendering performance heuristics
  if (metrics.jsxInlineObjectPropCount >= 20) {
    findings.push({
      ruleId: "inline-object-prop",
      severity: "warning",
      message: `Many inline object/array props (${metrics.jsxInlineObjectPropCount}).`,
    });
  } else if (metrics.jsxInlineObjectPropCount >= 8) {
    findings.push({
      ruleId: "inline-object-prop",
      severity: "info",
      message: `Inline object/array props detected (${metrics.jsxInlineObjectPropCount}).`,
    });
  }

  if (metrics.jsxInlineFunctionPropCount >= 25) {
    findings.push({
      ruleId: "inline-function-prop",
      severity: "warning",
      message: `Many inline function props (${metrics.jsxInlineFunctionPropCount}).`,
    });
  } else if (metrics.jsxInlineFunctionPropCount >= 10) {
    findings.push({
      ruleId: "inline-function-prop",
      severity: "info",
      message: `Inline function props detected (${metrics.jsxInlineFunctionPropCount}).`,
    });
  }

  if (metrics.mapMissingKeyCount >= 5) {
    findings.push({
      ruleId: "large-list-render-without-key",
      severity: "high",
      message: `List rendering likely missing key (${metrics.mapMissingKeyCount} map() returns without key).`,
    });
  } else if (metrics.mapMissingKeyCount >= 1) {
    findings.push({
      ruleId: "large-list-render-without-key",
      severity: "warning",
      message: `List rendering likely missing key (${metrics.mapMissingKeyCount} map() return without key).`,
    });
  }

  if (metrics.conditionalExpressionMaxDepth >= 6) {
    findings.push({
      ruleId: "expensive-render-branching",
      severity: "warning",
      message: `Deep conditional rendering detected (max conditional depth ${metrics.conditionalExpressionMaxDepth}).`,
    });
  } else if (metrics.conditionalExpressionMaxDepth >= 4) {
    findings.push({
      ruleId: "expensive-render-branching",
      severity: "info",
      message: `Complex conditional rendering detected (max conditional depth ${metrics.conditionalExpressionMaxDepth}).`,
    });
  }

  // Coupling / orchestration heuristics
  if (importCount >= 40 && hooksUsed.length >= 6 && metrics.handlerLikeFunctionCount >= 10) {
    findings.push({
      ruleId: "mixed-orchestration-and-ui",
      severity: "warning",
      message: `Mixed orchestration signals (imports:${importCount}, hooks:${hooksUsed.length}, handlers:${metrics.handlerLikeFunctionCount}).`,
    });
  }

  if (metrics.routerImportSignal && dataClientSignalsCount >= 1) {
    findings.push({
      ruleId: "navigation-and-data-loading-coupled",
      severity: "info",
      message: `Routing + data client signals detected in same module.`,
    });
  }

  if (metrics.propsDotInJsxCount >= 25 || (metrics.jsxSpreadPropsCount >= 1 && metrics.propsDotInJsxCount >= 10)) {
    findings.push({
      ruleId: "prop-drilling-suspected",
      severity: "info",
      message: `Props forwarding signals detected (props.* in JSX:${metrics.propsDotInJsxCount}, spread props:${metrics.jsxSpreadPropsCount}).`,
    });
  }

  return findings;
}

export function analyzeReactComponentFile(filePath: string): AnalyzedComponent | null {
  let content: string;
  try {
    content = fs.readFileSync(filePath, "utf-8");
  } catch {
    return null;
  }

  const lines = content.split(/\r?\n/);
  const lineCount = lines.length;
  const sf = ts.createSourceFile(
    filePath,
    content,
    ts.ScriptTarget.ES2022,
    true,
    scriptKindForFile(filePath)
  );

  let importCount = 0;
  for (const stmt of sf.statements) {
    if (ts.isImportDeclaration(stmt)) importCount += 1;
  }
  const hooksUsed = extractHooksUsedFromAst(sf);
  const exportName = discoverExportName(content);
  const kind = inferKindFromAst(sf);
  const jsx = usesJsxFromAst(sf);

  if (!jsx && !exportName) {
    return null;
  }

  const metrics = analyzeReactAstMetrics(sf);
  const findings = computeFindings({
    lineCount,
    importCount,
    hooksUsed,
    metrics,
    dataClientSignalsCount: metrics.dataClientSignals.size,
  });

  return {
    filePath,
    exportName,
    kind,
    usesJSX: jsx,
    hooksUsed,
    lineCount,
    importCount,
    findings,
  };
}

