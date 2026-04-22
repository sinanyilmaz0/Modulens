/**
 * Centralized React rule metadata for Modulens.
 * This is the reference catalog used by the HTML report (Rules page + drawers).
 */

export type RuleCategory =
  | "component-size"
  | "dependency-management"
  | "hooks-and-effects"
  | "rendering-performance"
  | "boundaries-and-coupling";

export type RuleSeverity = "critical" | "high" | "warning" | "info";

export type RuleImpactCategory =
  | "informational"
  | "local_maintainability"
  | "cross_cutting_maintainability"
  | "behavior_leak_risk";

export interface RuleMetadata {
  id: string;
  title: string;
  category: RuleCategory;
  severity: RuleSeverity;
  explanation: string;
  whyItMatters: string;
  badExample: string;
  goodExample: string;
  refactorDirection: string;
  impactCategory: RuleImpactCategory;
  /** 1 = highest priority, 5 = lowest */
  actionPriority: number;
  suggestedAction: string;
  commonFalsePositives?: string;
}

export const RULES_REGISTRY: RuleMetadata[] = [
  {
    id: "component-size",
    title: "Component/File Too Large",
    category: "component-size",
    severity: "high",
    explanation:
      "Large component files tend to mix concerns (rendering, data fetching, state, navigation) and become hard to evolve safely.",
    whyItMatters:
      "Size correlates with hidden coupling and change risk. Large components are harder to test and refactor and usually accumulate accidental complexity.",
    badExample:
      "A single 900+ line component that contains data loading, derived state, event handlers, and deeply nested JSX.",
    goodExample:
      "A thin container that composes presentational subcomponents and extracts reusable logic into custom hooks and utilities.",
    refactorDirection:
      "Split into subcomponents, extract custom hooks for logic/state, and move orchestration into a dedicated module/facade.",
    impactCategory: "cross_cutting_maintainability",
    actionPriority: 2,
    suggestedAction: "Split the component and extract logic into custom hooks/modules.",
  },
  {
    id: "dependency-fan-in",
    title: "High Import Count (Dependency Fan-In)",
    category: "dependency-management",
    severity: "warning",
    explanation:
      "A module that imports many dependencies often acts as an orchestration hub and becomes fragile as dependencies evolve.",
    whyItMatters:
      "High fan-in is a common smell for poor boundaries. It increases surface area, makes mocking harder, and signals mixed responsibilities.",
    badExample:
      "A component importing dozens of UI widgets, services, data clients, and utility helpers directly.",
    goodExample:
      "A component importing a small number of cohesive modules (UI primitives + a single facade/data hook).",
    refactorDirection:
      "Introduce a facade module, group related helpers, and push dependency selection down into domain modules/hooks.",
    impactCategory: "local_maintainability",
    actionPriority: 3,
    suggestedAction: "Reduce imports by introducing facades and clearer module boundaries.",
    commonFalsePositives:
      "Barrel files and UI composition layers may naturally import many components; prioritize modules that also have high findings/severity.",
  },
  {
    id: "hook-density",
    title: "High Hook Density (Complex Component Lifecycle)",
    category: "hooks-and-effects",
    severity: "warning",
    explanation:
      "Many hooks in one component—especially combined with effects—often signals that the component is doing too much and lifecycle logic is scattered.",
    whyItMatters:
      "Hook-heavy components are harder to reason about and can hide subtle bugs (stale closures, effect dependencies, re-render cascades).",
    badExample:
      "A component with multiple effects, memos, callbacks, and refs mixed with complex conditional rendering.",
    goodExample:
      "A small component with a few focused hooks, with complex logic extracted into custom hooks or colocated modules.",
    refactorDirection:
      "Extract custom hooks, split responsibilities, and reduce effect-driven orchestration where possible.",
    impactCategory: "local_maintainability",
    actionPriority: 3,
    suggestedAction: "Extract custom hooks and split lifecycle responsibilities.",
    commonFalsePositives:
      "Some container components legitimately use multiple hooks; focus on those with high findings or frequent changes.",
  },
  {
    id: "high-jsx-size",
    title: "Large JSX Tree (Render Surface Too Big)",
    category: "component-size",
    severity: "warning",
    explanation:
      "A very large JSX tree (many elements or deep nesting) usually indicates the component is doing too much rendering work and mixing layout concerns.",
    whyItMatters:
      "Large render surfaces are harder to refactor safely and often hide duplicated UI patterns. Deep nesting also increases cognitive load and makes changes risky.",
    badExample:
      "A single component rendering an entire page with deeply nested conditional blocks and repeated UI patterns inline.",
    goodExample:
      "Split the UI into cohesive subcomponents and keep the parent component focused on composition.",
    refactorDirection:
      "Extract sections into dedicated subcomponents, flatten nesting where possible, and introduce reusable UI building blocks.",
    impactCategory: "local_maintainability",
    actionPriority: 3,
    suggestedAction: "Extract repeated UI blocks into subcomponents and flatten the JSX structure.",
    commonFalsePositives:
      "Some presentational layout components can be JSX-heavy by design. Prioritize those that also have many hooks, imports, or frequent churn.",
  },
  {
    id: "too-many-handlers",
    title: "Too Many Event Handlers (UI Orchestration in One File)",
    category: "component-size",
    severity: "warning",
    explanation:
      "A component defining many handler functions (onX/handleX) is often a sign of mixed responsibilities and UI logic accumulation.",
    whyItMatters:
      "Handler-heavy components become magnets for more behavior. They are harder to test and reason about because state transitions and side-effects are scattered.",
    badExample:
      "A component containing many handlers like onSave/onCancel/onEdit/onDelete/onExpand, plus multiple effects and local state flags.",
    goodExample:
      "Handlers are grouped by concern, delegated to child components, or extracted into a custom hook/facade.",
    refactorDirection:
      "Extract handler groups into custom hooks (useXxxActions), move orchestration to a facade module, and keep the component focused on composition.",
    impactCategory: "local_maintainability",
    actionPriority: 3,
    suggestedAction: "Extract action/handler groups into custom hooks or a facade module.",
    commonFalsePositives:
      "Some small forms legitimately have several handlers. Prioritize components that also have high import/hook counts.",
  },
  {
    id: "deep-relative-imports",
    title: "Deep Relative Imports (Boundary Leakage)",
    category: "dependency-management",
    severity: "warning",
    explanation:
      "Imports like ../../../../foo indicate the module depends on distant internals and boundaries are likely unclear.",
    whyItMatters:
      "Deep relative imports make refactors painful and suggest cross-layer coupling. It becomes hard to move code without breaking many consumers.",
    badExample:
      "A feature component importing deep into another feature's internal folders via ../../../.. paths.",
    goodExample:
      "Import from stable public entry points (feature root exports, shared packages, or clearly defined modules).",
    refactorDirection:
      "Introduce public exports (barrels at the module boundary), re-home shared logic, and avoid importing internals across layers.",
    impactCategory: "cross_cutting_maintainability",
    actionPriority: 3,
    suggestedAction: "Replace deep relative imports with stable public module entry points.",
  },
  {
    id: "barrel-overuse",
    title: "Barrel/Index Import Overuse",
    category: "dependency-management",
    severity: "info",
    explanation:
      "Excessive reliance on index/barrel imports can obscure dependency direction and increase accidental coupling through wide exports.",
    whyItMatters:
      "Barrels can hide what is actually used and make dependency graphs harder to understand. They also increase the risk of circular imports in large codebases.",
    badExample:
      "A component importing most dependencies from multiple index files without clear module boundaries.",
    goodExample:
      "Use barrels only at well-defined boundaries; otherwise import from the nearest stable module that owns the symbol.",
    refactorDirection:
      "Limit barrel exports to intentional public APIs and import directly from owning modules when it improves clarity.",
    impactCategory: "informational",
    actionPriority: 5,
    suggestedAction: "Use barrels as explicit public APIs; avoid wide, ambiguous index exports.",
    commonFalsePositives:
      "Some projects standardize on barrels for ergonomics. Treat as informational unless paired with high coupling/size findings.",
  },
  {
    id: "multiple-data-clients",
    title: "Multiple Data Client Patterns in One Module",
    category: "dependency-management",
    severity: "warning",
    explanation:
      "Using multiple data client patterns (e.g., fetch + axios + GraphQL clients) in one module often indicates inconsistent data boundaries.",
    whyItMatters:
      "Mixing client patterns increases complexity and makes retries, caching, error handling, and auth inconsistent. It becomes difficult to evolve data access safely.",
    badExample:
      "A component calling fetch in one effect and axios in another, plus direct GraphQL client usage elsewhere.",
    goodExample:
      "A single, consistent data access layer (hooks or services) used by UI components.",
    refactorDirection:
      "Introduce a data facade (useXxxQuery/useXxxMutation) or service module and consolidate on one client pattern per domain.",
    impactCategory: "cross_cutting_maintainability",
    actionPriority: 3,
    suggestedAction: "Consolidate data access behind a hook/service facade and standardize client usage.",
  },
  {
    id: "multiple-useEffect",
    title: "Many useEffect Hooks (Lifecycle Orchestration Smell)",
    category: "hooks-and-effects",
    severity: "warning",
    explanation:
      "Several useEffect hooks in one component is often a sign of scattered orchestration and implicit lifecycle coupling.",
    whyItMatters:
      "Multiple effects increase the chance of subtle bugs (stale closures, incorrect deps, re-render cascades) and make behavior harder to predict.",
    badExample:
      "A component with 4+ effects for fetching, subscriptions, UI sync, and navigation side-effects.",
    goodExample:
      "Effects are consolidated or extracted into custom hooks with clear responsibilities and stable dependencies.",
    refactorDirection:
      "Extract effects into custom hooks (useXxx) or a facade module. Prefer event-driven flows over effect-driven orchestration when possible.",
    impactCategory: "local_maintainability",
    actionPriority: 3,
    suggestedAction: "Extract effects into custom hooks and reduce scattered lifecycle orchestration.",
  },
  {
    id: "effect-without-deps",
    title: "useEffect Without Dependency Array",
    category: "hooks-and-effects",
    severity: "warning",
    explanation:
      "A useEffect call without a dependency array runs after every render, which is often unintended and can cause performance problems or repeated side-effects.",
    whyItMatters:
      "Effects that run on every render can create re-render loops, duplicate requests, repeated subscriptions, and hard-to-debug behavior changes.",
    badExample:
      "useEffect(() => { fetchData(); });",
    goodExample:
      "useEffect(() => { fetchData(); }, [id]); or move work to an event handler.",
    refactorDirection:
      "Add a correct dependency array or refactor to explicit triggers (events, derived state, or data hooks).",
    impactCategory: "behavior_leak_risk",
    actionPriority: 2,
    suggestedAction: "Add a dependency array (or refactor) to avoid running on every render.",
    commonFalsePositives:
      "Some effects intentionally run on every render for instrumentation. Keep severity lower if the effect is trivial and safe.",
  },
  {
    id: "async-effect",
    title: "Async useEffect Callback",
    category: "hooks-and-effects",
    severity: "warning",
    explanation:
      "Marking the useEffect callback as async makes it return a Promise, which React treats as a cleanup function (incorrect).",
    whyItMatters:
      "This can lead to unhandled rejections or cleanup not running as intended. It also obscures cancellation/teardown behavior.",
    badExample:
      "useEffect(async () => { await load(); }, [id]);",
    goodExample:
      "useEffect(() => { let cancelled=false; (async()=>{...})(); return ()=>{cancelled=true}; }, [id]);",
    refactorDirection:
      "Wrap async logic inside the effect body and return an actual cleanup function (or use a data fetching hook).",
    impactCategory: "behavior_leak_risk",
    actionPriority: 2,
    suggestedAction: "Avoid async effect callbacks; wrap async work and return real cleanup.",
  },
  {
    id: "timer-in-effect-without-cleanup",
    title: "Timer Created in Effect Without Cleanup",
    category: "hooks-and-effects",
    severity: "high",
    explanation:
      "An effect that creates timers (setTimeout/setInterval) without returning cleanup risks timers firing after unmount or during stale renders.",
    whyItMatters:
      "Uncleared timers cause memory leaks, unexpected state updates, and flaky behavior during navigation and fast re-renders.",
    badExample:
      "useEffect(() => { const id = setInterval(poll, 5000); }, []);",
    goodExample:
      "useEffect(() => { const id = setInterval(poll, 5000); return () => clearInterval(id); }, []);",
    refactorDirection:
      "Return cleanup from the effect and ensure timer IDs are captured in the closure.",
    impactCategory: "behavior_leak_risk",
    actionPriority: 1,
    suggestedAction: "Return cleanup from effect: clearTimeout/clearInterval for created timers.",
  },
  {
    id: "listener-in-effect-without-cleanup",
    title: "Event Listener in Effect Without Cleanup",
    category: "hooks-and-effects",
    severity: "high",
    explanation:
      "An effect that registers event listeners without cleanup risks listeners firing after unmount and retaining references.",
    whyItMatters:
      "Unremoved listeners can leak memory and trigger unexpected callbacks. They are also a common source of subtle bugs in complex UIs.",
    badExample:
      "useEffect(() => { window.addEventListener('resize', onResize); }, []);",
    goodExample:
      "useEffect(() => { window.addEventListener('resize', onResize); return () => window.removeEventListener('resize', onResize); }, []);",
    refactorDirection:
      "Return cleanup and ensure removeEventListener uses the same handler reference.",
    impactCategory: "behavior_leak_risk",
    actionPriority: 1,
    suggestedAction: "Return cleanup from effect and remove registered event listeners.",
  },
  {
    id: "effect-missing-cleanup-suspected",
    title: "Effect Cleanup Likely Missing (Resource Ownership Unclear)",
    category: "hooks-and-effects",
    severity: "warning",
    explanation:
      "The effect body includes signals of resources (timers, listeners, subscriptions) but no cleanup function is returned.",
    whyItMatters:
      "Without clear ownership, leaks and post-unmount updates are easy to introduce and hard to verify during code review.",
    badExample:
      "useEffect(() => { subscribe(...); setTimeout(...); }, [x]);",
    goodExample:
      "Use effect cleanup, AbortController, or subscription disposers; or move resource ownership into a dedicated hook.",
    refactorDirection:
      "Make resource ownership explicit: store IDs/handlers/disposers and return a cleanup function.",
    impactCategory: "behavior_leak_risk",
    actionPriority: 2,
    suggestedAction: "Make resource ownership explicit and return cleanup from the effect.",
    commonFalsePositives:
      "Some resources are owned by external libraries and auto-cleaned. Verify library semantics before changing.",
  },
  {
    id: "state-in-effect-loop-risk",
    title: "State Updates Inside Effects (Loop Risk)",
    category: "hooks-and-effects",
    severity: "info",
    explanation:
      "Effects that frequently call state setters can accidentally create render loops or trigger cascades, especially when dependencies are broad.",
    whyItMatters:
      "Loop-like behavior is hard to detect in review and can cause performance regressions or subtle UI glitches.",
    badExample:
      "useEffect(() => { setX(computeX()); setY(computeY()); }, [x, y, data]);",
    goodExample:
      "Prefer derived state, memoization, or explicit events. Keep effect dependencies narrow and updates minimal.",
    refactorDirection:
      "Reduce effect-driven state synchronization; prefer derived state or move orchestration into a dedicated hook.",
    impactCategory: "informational",
    actionPriority: 4,
    suggestedAction: "Avoid effect-driven state synchronization; prefer derived state or custom hooks.",
  },
  {
    id: "inline-object-prop",
    title: "Inline Object/Array Props (Referential Instability)",
    category: "rendering-performance",
    severity: "info",
    explanation:
      "Passing inline objects/arrays as props creates new references on every render, often defeating memoization and causing avoidable re-renders.",
    whyItMatters:
      "Referential instability can cause child components to re-render even when values are effectively unchanged, hurting performance at scale.",
    badExample:
      "<Child options={{ size: 'sm' }} items={[1,2,3]} />",
    goodExample:
      "Memoize objects/arrays with useMemo or define constants outside the component, especially for memoized children.",
    refactorDirection:
      "Extract stable objects/arrays (useMemo / module constants) and keep props referentially stable when memoization is used.",
    impactCategory: "informational",
    actionPriority: 4,
    suggestedAction: "Memoize inline objects/arrays or extract constants to stabilize props.",
    commonFalsePositives:
      "For small trees without memoization, this may not matter. Prioritize hot paths and memoized children.",
  },
  {
    id: "inline-function-prop",
    title: "Inline Function Props (Re-render Pressure)",
    category: "rendering-performance",
    severity: "info",
    explanation:
      "Passing inline functions as props often forces child re-renders and can prevent memoization from being effective.",
    whyItMatters:
      "Inline callbacks create new references on each render. In lists and large component trees, this amplifies rendering cost.",
    badExample:
      "<Row onClick={() => select(id)} /> inside a big list.",
    goodExample:
      "Use useCallback or lift handlers to stable references; consider event delegation for large lists.",
    refactorDirection:
      "Stabilize callbacks (useCallback), reduce prop drilling, or use event delegation patterns when rendering many items.",
    impactCategory: "informational",
    actionPriority: 4,
    suggestedAction: "Use useCallback or stable handlers; avoid inline callbacks in large lists.",
    commonFalsePositives:
      "Inline functions are often fine for small subtrees. Prioritize components in lists or frequently re-rendered parents.",
  },
  {
    id: "large-list-render-without-key",
    title: "List Render Missing key (map → JSX without key)",
    category: "rendering-performance",
    severity: "warning",
    explanation:
      "Rendering lists without stable keys causes React to mis-match items during reconciliation, leading to state bugs and unnecessary DOM work.",
    whyItMatters:
      "Missing keys can produce subtle UI issues (wrong item preserved, input cursor jumps) and increases reconciliation cost in lists.",
    badExample:
      "items.map((x) => <Row item={x} />) (no key).",
    goodExample:
      "items.map((x) => <Row key={x.id} item={x} />).",
    refactorDirection:
      "Add a stable key (prefer an ID from data; avoid array index when items reorder).",
    impactCategory: "local_maintainability",
    actionPriority: 3,
    suggestedAction: "Add stable keys when rendering lists (avoid index keys for reorderable lists).",
    commonFalsePositives:
      "Some render helpers add keys inside the child. Verify the JSX returned by map actually sets key on the outermost element.",
  },
  {
    id: "expensive-render-branching",
    title: "Complex Conditional Rendering (Deep Branching)",
    category: "rendering-performance",
    severity: "info",
    explanation:
      "Deeply nested ternaries/conditions in render logic often indicates complex UI state and makes rendering hard to follow.",
    whyItMatters:
      "Branch-heavy renders are difficult to test and refactor. They frequently lead to duplicated UI fragments and inconsistent states.",
    badExample:
      "Nested ternaries and chains of && conditions across many UI states inside JSX.",
    goodExample:
      "Extract render branches into named functions/components or use a state machine/explicit UI states.",
    refactorDirection:
      "Refactor into smaller subcomponents or explicit render functions per state; reduce nesting depth.",
    impactCategory: "informational",
    actionPriority: 4,
    suggestedAction: "Extract complex branches into subcomponents or explicit UI state renderers.",
  },
  {
    id: "mixed-orchestration-and-ui",
    title: "Mixed Orchestration and UI (Boundary Smell)",
    category: "boundaries-and-coupling",
    severity: "warning",
    explanation:
      "A module that combines high imports, many hooks/effects, and many handlers is likely mixing orchestration concerns with presentation.",
    whyItMatters:
      "Mixed concerns increase coupling and make changes risky: data loading, navigation, and UI rendering evolve at different rates but become entangled.",
    badExample:
      "A component that imports many services, performs data fetching in effects, manages lots of local state, and renders a large UI tree.",
    goodExample:
      "A thin container delegates data access to hooks/services and composes presentational components with stable props.",
    refactorDirection:
      "Split into a container (orchestration) + presentational components; introduce a facade hook/module for data and side-effects.",
    impactCategory: "cross_cutting_maintainability",
    actionPriority: 3,
    suggestedAction: "Split orchestration from presentation using container + presentational components/hooks.",
  },
  {
    id: "navigation-and-data-loading-coupled",
    title: "Navigation and Data Loading Coupled",
    category: "boundaries-and-coupling",
    severity: "info",
    explanation:
      "Using routing/navigation hooks together with direct data fetching in the same module can tightly couple navigation and data access.",
    whyItMatters:
      "Tight coupling makes reuse difficult and can cause race conditions or duplicated requests across navigation changes.",
    badExample:
      "A component reads params via router hooks and calls fetch/axios directly inside effects, with navigation decisions intertwined.",
    goodExample:
      "Decouple data loading into dedicated hooks/services; let the router layer only pass stable identifiers/route state.",
    refactorDirection:
      "Introduce route-level data hooks or loaders, and keep navigation concerns separate from data access details.",
    impactCategory: "informational",
    actionPriority: 4,
    suggestedAction: "Decouple routing from data fetching by using route data hooks/loaders.",
    commonFalsePositives:
      "Small pages may combine these concerns acceptably. Treat as informational unless the component is already complex.",
  },
  {
    id: "prop-drilling-suspected",
    title: "Prop Drilling Suspected (Props Passed Through Deeply)",
    category: "boundaries-and-coupling",
    severity: "info",
    explanation:
      "Frequent props.* usage and spreading props in JSX can indicate prop drilling and unclear ownership of data/behavior.",
    whyItMatters:
      "Prop drilling increases coupling between distant components and makes refactors difficult. It can also hide where state truly lives.",
    badExample:
      "A component forwards many props to children via {...props} and many props.* expressions without a clear boundary.",
    goodExample:
      "Define clear component APIs, use context sparingly for cross-cutting concerns, or introduce a ViewModel/facade hook.",
    refactorDirection:
      "Clarify component boundaries: pass only needed props, group related props, or move shared concerns into context/facade hooks.",
    impactCategory: "informational",
    actionPriority: 5,
    suggestedAction: "Reduce prop drilling by clarifying boundaries and grouping or localizing props.",
    commonFalsePositives:
      "Some wrapper components intentionally forward props. Treat as informational unless paired with high complexity findings.",
  },
];

const CATEGORY_ORDER: RuleCategory[] = [
  "component-size",
  "dependency-management",
  "hooks-and-effects",
  "rendering-performance",
  "boundaries-and-coupling",
];

export function getRulesByCategory(): Map<RuleCategory, RuleMetadata[]> {
  const map = new Map<RuleCategory, RuleMetadata[]>();
  for (const cat of CATEGORY_ORDER) map.set(cat, []);
  for (const rule of RULES_REGISTRY) {
    const list = map.get(rule.category) ?? [];
    list.push(rule);
    map.set(rule.category, list);
  }
  return map;
}

export function getRuleById(id: string): RuleMetadata | undefined {
  return RULES_REGISTRY.find((r) => r.id === id);
}

