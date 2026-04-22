import type { ReactComponentSummary } from "./scan-result";
import type {
  RefactorOption,
  StructureAnalysisResult,
  StructureConcern,
  StructureConcernConfidence,
  StructureConcernImpact,
  StructureConcernType,
  AffectedAreaWithCount,
  RefactorEffortEstimate,
  SuspiciousPlacementDetail,
} from "./structure-models";

const GENERIC_FOLDER_NAMES = new Set([
  "shared",
  "common",
  "ui",
  "components",
  "layout",
  "core",
  "utils",
  "helpers",
  "hooks",
  "lib",
  "services",
]);

const SHARED_DUMPING_FOLDERS = new Set(["shared", "common", "ui", "components"]);

const FEATURE_BOUNDARY_PAIRS: Array<[string, string]> = [
  ["admin", "public"],
  ["private", "public"],
  ["internal", "external"],
  ["backend", "frontend"],
];

const FEATURE_SPECIFIC_ROLES = new Set([
  "page",
  "container",
  "detail",
  "list",
  "editor",
] as const);

const PAGE_LIKE_ROLES = new Set(["page", "container"]);

const LEGITIMATE_SHARED_UI_NAMES = new Set([
  "topbar",
  "top-bar",
  "footer",
  "header",
  "dropdown",
  "modal",
  "dialog",
  "picker",
  "selector",
  "input",
  "button",
  "card",
  "chip",
  "badge",
  "spinner",
  "loader",
  "tooltip",
  "accordion",
  "tabs",
  "breadcrumb",
  "pagination",
  "table",
  "form",
  "search",
  "filter",
  "layout",
  "sidebar",
  "nav",
  "menu",
]);

const MAX_SAMPLE_PATHS = 5;

const EFFORT_BY_TYPE: Record<StructureConcernType, RefactorEffortEstimate> = {
  "deep-nesting": "medium",
  "shared-dumping-risk": "high",
  "generic-folder-overuse": "medium",
  "suspicious-placement": "low",
  "feature-boundary-blur": "medium",
  "folder-density-concern": "low",
};

const DEEP_NESTING_DEPTH_WEAK = 10;
const DEEP_NESTING_DEPTH_STRONG = 12;
const SHARED_DUMPING_THRESHOLD = 20;
const GENERIC_FOLDER_OVERUSE_RATIO = 0.6;
const FOLDER_DENSITY_THRESHOLD = 15;
const MIN_SIBLINGS_OVERLOADED = 10;
const MIN_LOW_CONFIDENCE_COUNT = 3;

function normalizePath(p: string): string {
  return (p ?? "").replace(/\\/g, "/");
}

function getPathSegments(p: string): string[] {
  return normalizePath(p).split("/").filter(Boolean);
}

function getParentDir(p: string): string {
  const segs = getPathSegments(p);
  if (segs.length <= 1) return "";
  return segs.slice(0, -1).join("/");
}

function getPathDepth(p: string): number {
  return getPathSegments(p).length;
}

function pathContainsFolder(p: string, folderName: string): boolean {
  const segs = getPathSegments(p);
  return segs.some((s) => s.toLowerCase() === folderName.toLowerCase());
}

function pathContainsAnyFolder(p: string, folders: Set<string>): boolean {
  const segs = getPathSegments(p);
  return segs.some((s) => folders.has(s.toLowerCase()));
}

function countGenericFoldersInPath(p: string): number {
  const segs = getPathSegments(p);
  return segs.filter((s) => GENERIC_FOLDER_NAMES.has(s.toLowerCase())).length;
}

function hasRepeatedComponentsInPath(p: string): boolean {
  const segs = getPathSegments(p);
  const count = segs.filter((s) => s.toLowerCase() === "components").length;
  return count >= 2;
}

function getFileNameBase(p: string): string {
  const segs = getPathSegments(p);
  const file = segs[segs.length - 1] ?? "";
  return file
    .replace(/\.(tsx|ts|jsx|js)$/i, "")
    .replace(/\.component$/i, "")
    .toLowerCase();
}

function isLegitimateSharedUI(p: string): boolean {
  const base = getFileNameBase(p);
  const baseNorm = base.replace(/-/g, "");
  for (const name of Array.from(LEGITIMATE_SHARED_UI_NAMES)) {
    const nameNorm = name.replace(/-/g, "");
    if (base === name || base.includes(name) || baseNorm.includes(nameNorm)) return true;
  }
  return false;
}

function normalizeFeatureName(raw: string): string {
  return (raw ?? "")
    .trim()
    .replace(/^@/g, "")
    .replace(/[^a-zA-Z0-9/_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-/]+|[-/]+$/g, "")
    .toLowerCase();
}

function inferFeatureFromPath(p: string): string | null {
  const segs = getPathSegments(p).map((s) => s.toLowerCase());
  const srcIdx = segs.indexOf("src");
  const afterSrc = srcIdx >= 0 ? segs.slice(srcIdx + 1) : segs;
  const featIdx = afterSrc.indexOf("features");
  if (featIdx >= 0 && afterSrc[featIdx + 1]) return afterSrc[featIdx + 1]!;
  const appIdx = afterSrc.indexOf("app");
  if (appIdx >= 0 && afterSrc[appIdx + 1]) return afterSrc[appIdx + 1]!;
  const pagesIdx = afterSrc.indexOf("pages");
  if (pagesIdx >= 0 && afterSrc[pagesIdx + 1]) return afterSrc[pagesIdx + 1]!;
  const first = afterSrc[0];
  if (!first) return null;
  if (["shared", "common", "ui", "components", "lib", "core"].includes(first)) return null;
  return first;
}

function computeAreaCounts(paths: string[]): AffectedAreaWithCount[] {
  const counts = new Map<string, number>();
  for (const raw of paths) {
    const norm = normalizePath(raw);
    const areaRaw = inferFeatureFromPath(norm) ?? "other";
    const canonical = areaRaw === "other" ? "other" : normalizeFeatureName(areaRaw);
    const key = canonical || "other";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const entries = Array.from(counts.entries()).map(([area, count]) => ({ area, count }));
  const withoutOther = entries.filter((e) => e.area !== "other").sort((a, b) => b.count - a.count);
  const other = entries.find((e) => e.area === "other");
  if (other) withoutOther.push(other);
  return withoutOther;
}

function deriveImpact(confidence: StructureConcernConfidence, affectedCount: number): StructureConcernImpact {
  if (confidence === "high" && affectedCount >= 10) return "high";
  if (confidence === "medium" || affectedCount >= 5) return "medium";
  return "low";
}

type InferredRole = "page" | "container" | "detail" | "list" | "editor";

function inferRoleFromPathAndName(args: {
  filePath: string;
  exportName?: string;
}): { role: InferredRole | null; confidence: number } {
  const fp = normalizePath(args.filePath).toLowerCase();
  const name = (args.exportName ?? "").toLowerCase();
  const fileBase = getFileNameBase(args.filePath);
  const hay = `${fp} ${name} ${fileBase}`;

  const hit = (re: RegExp) => (re.test(hay) ? 1 : 0);

  const pageSignals =
    hit(/\/pages?\//) +
    hit(/\bpage\b/) +
    hit(/page(\d+)?$/) +
    hit(/\/routes?\//) +
    hit(/\/screens?\//);
  const containerSignals =
    hit(/\bcontainer\b/) + hit(/container(\d+)?$/) + hit(/\/containers?\//);
  const detailSignals =
    hit(/\bdetail\b/) + hit(/detail(\d+)?$/) + hit(/\/details?\//);
  const listSignals = hit(/\blist\b/) + hit(/list(\d+)?$/) + hit(/\/lists?\//);
  const editorSignals =
    hit(/\beditor\b/) + hit(/editor(\d+)?$/) + hit(/\/edit(ors?)?\//);

  const candidatesRaw = [
    { role: "page" as const, score: pageSignals },
    { role: "container" as const, score: containerSignals },
    { role: "detail" as const, score: detailSignals },
    { role: "list" as const, score: listSignals },
    { role: "editor" as const, score: editorSignals },
  ];
  const candidates = candidatesRaw.filter(
    (c): c is { role: InferredRole; score: number } => c.score > 0
  );

  if (candidates.length === 0) return { role: null, confidence: 0 };
  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0]!;
  const confidence = Math.min(0.95, 0.35 + best.score * 0.2);
  return { role: best.role, confidence };
}

function dominantIssueFromFindings(c: ReactComponentSummary | undefined): string | undefined {
  if (!c?.findings?.length) return undefined;
  const severityRank = (s: string) =>
    s === "critical" ? 4 : s === "high" ? 3 : s === "warning" ? 2 : s === "info" ? 1 : 0;
  let best = c.findings[0]!;
  for (const f of c.findings) {
    if (severityRank(f.severity) > severityRank(best.severity)) best = f;
  }
  return best.ruleId || undefined;
}

function createConcern(
  concernType: StructureConcernType,
  affectedPaths: string[],
  explanation: string,
  whyItMatters: string,
  refactorDirection: string,
  confidence: StructureConcernConfidence,
  whyFlaggedHere?: string,
  extras?: { suspiciousPlacementDetails?: SuspiciousPlacementDetail[]; refactorOptions?: RefactorOption[] }
): StructureConcern {
  const unique = Array.from(new Set(affectedPaths.map(normalizePath)));
  const samplePaths = unique.slice(0, MAX_SAMPLE_PATHS);
  const affectedCount = unique.length;
  const areaCounts = computeAreaCounts(unique);
  const affectedAreas = areaCounts.map(({ area }) => area);
  const concern: StructureConcern = {
    concernType,
    affectedPaths: unique,
    affectedCount,
    explanation,
    whyItMatters,
    refactorDirection,
    samplePaths,
    affectedAreas: affectedAreas.length ? affectedAreas : undefined,
    affectedAreasWithCounts: areaCounts.length ? areaCounts : undefined,
    confidence,
    impact: deriveImpact(confidence, affectedCount),
    effortEstimate: EFFORT_BY_TYPE[concernType],
    whyFlaggedHere,
  };
  if (extras?.suspiciousPlacementDetails?.length) concern.suspiciousPlacementDetails = extras.suspiciousPlacementDetails;
  if (extras?.refactorOptions?.length) concern.refactorOptions = extras.refactorOptions;
  return concern;
}

function shouldSuppressLowConfidence(concern: StructureConcern): boolean {
  if (concern.confidence !== "low") return false;
  // Some concerns are valuable even when triggered by only 1–2 paths.
  // Example: boundary-blur is often a single-path naming/placement signal.
  if (concern.concernType === "feature-boundary-blur") return false;
  if (concern.concernType === "suspicious-placement") return concern.affectedCount < 1;
  return concern.affectedCount < MIN_LOW_CONFIDENCE_COUNT;
}

export interface StructureAnalyzerInput {
  /** Workspace-relative file paths. */
  componentPaths: string[];
  /** Optional component summaries to enrich role/dominantIssue heuristics. */
  components?: ReactComponentSummary[];
}

export function computeStructureConcerns(input: StructureAnalyzerInput): StructureAnalysisResult {
  const allPaths = (input.componentPaths ?? []).map(normalizePath).filter(Boolean);
  const componentsByPath = new Map<string, ReactComponentSummary>();
  for (const c of input.components ?? []) {
    componentsByPath.set(normalizePath(c.filePath), c);
  }

  const inferredByPath = new Map<
    string,
    { componentRole?: InferredRole; roleConfidence?: number; dominantIssue?: string }
  >();
  for (const p of allPaths) {
    const summary = componentsByPath.get(p);
    const role = inferRoleFromPathAndName({ filePath: p, exportName: summary?.exportName });
    inferredByPath.set(p, {
      componentRole: role.role ?? undefined,
      roleConfidence: role.confidence,
      dominantIssue: dominantIssueFromFindings(summary),
    });
  }

  const byParentDir = new Map<string, string[]>();
  for (const p of allPaths) {
    const parent = getParentDir(p);
    const list = byParentDir.get(parent) ?? [];
    list.push(p);
    byParentDir.set(parent, list);
  }

  const concerns: StructureConcern[] = [];

  // A. Deep Nesting
  const deepNestingCandidates: Array<{ path: string; signals: number; depth: number }> = [];
  for (const p of allPaths) {
    const depth = getPathDepth(p);
    const parent = getParentDir(p);
    const siblingCount = byParentDir.get(parent)?.length ?? 0;

    let signals = 0;
    if (depth >= DEEP_NESTING_DEPTH_STRONG) signals += 2;
    else if (depth >= DEEP_NESTING_DEPTH_WEAK) signals += 1;
    if (countGenericFoldersInPath(p) >= 2) signals += 1;
    if (siblingCount >= MIN_SIBLINGS_OVERLOADED) signals += 1;
    if (hasRepeatedComponentsInPath(p)) signals += 1;

    if (signals >= 2) deepNestingCandidates.push({ path: p, signals, depth });
  }
  deepNestingCandidates.sort((a, b) => (b.signals - a.signals) || (b.depth - a.depth));
  const deepPaths = deepNestingCandidates.slice(0, 15).map((c) => c.path);
  if (deepPaths.length) {
    const confidence: StructureConcernConfidence =
      deepNestingCandidates[0]!.signals >= 4 ? "high" : deepNestingCandidates[0]!.signals >= 3 ? "medium" : "low";
    let explanation =
      "Deep nesting combined with repeated generic segments (pages, components, shared) can reduce maintainability.";
    if (confidence === "medium") explanation += " This concern is based on repeated deep path structure, not path length alone.";
    const c = createConcern(
      "deep-nesting",
      deepPaths,
      explanation,
      "Flatter structures improve clarity and make refactoring easier. Consider feature-based folders at a shallower depth.",
      "Flatten repeated page/component nesting where the same concern is described multiple times. Consider feature-based folders at a shallower depth.",
      confidence,
      "Flagged because affected files combine deep nesting with repeated generic segments such as pages, components, or shared."
    );
    if (!shouldSuppressLowConfidence(c)) concerns.push(c);
  }

  // B. Shared Dumping Risk
  const byDir = new Map<string, string[]>();
  for (const p of allPaths) {
    const dir = getParentDir(p);
    if (!dir) continue;
    const segments = getPathSegments(dir);
    const hasSharedDumpingFolder = segments.some((s) => SHARED_DUMPING_FOLDERS.has(s.toLowerCase()));
    if (!hasSharedDumpingFolder) continue;
    const list = byDir.get(dir) ?? [];
    list.push(p);
    byDir.set(dir, list);
  }

  const dumpingDirsWithRoles = Array.from(byDir.entries())
    .filter(([, files]) => files.length >= SHARED_DUMPING_THRESHOLD)
    .map(([dir, files]) => {
      const roles = new Set<string>();
      let legitimateCount = 0;
      for (const f of files) {
        const diag = inferredByPath.get(f);
        if (diag?.componentRole) roles.add(diag.componentRole);
        if (isLegitimateSharedUI(f)) legitimateCount++;
      }
      const mixedRoles = roles.size >= 3;
      const mostlyLegitimate = files.length > 0 && legitimateCount / files.length > 0.5;
      return { dir, files, mixedRoles, mostlyLegitimate };
    })
    .filter((x) => x.mixedRoles && !x.mostlyLegitimate);

  if (dumpingDirsWithRoles.length) {
    const allAffected = Array.from(new Set(dumpingDirsWithRoles.flatMap((x) => x.files).map(normalizePath)));
    concerns.push(
      createConcern(
        "shared-dumping-risk",
        allAffected,
        "Shared/common/ui folders with many files and mixed roles can blur ownership. Organizing by domain improves maintainability.",
        "Clear ownership makes changes safer. Domain-specific subfolders improve discoverability and reduce cross-cutting dependencies.",
        "Keep shared folders focused and responsibility-specific. Split overloaded generic folders into domain-based folders.",
        "high",
        "Flagged because these folders have high file count and mixed inferred roles (page, list, container, etc.)."
      )
    );
  }

  // C. Generic Folder Overuse
  const genericCount = allPaths.filter((p) => pathContainsAnyFolder(p, GENERIC_FOLDER_NAMES)).length;
  const overuseRatio = allPaths.length > 0 ? genericCount / allPaths.length : 0;

  const genericByDir = new Map<string, string[]>();
  for (const p of allPaths) {
    if (!pathContainsAnyFolder(p, SHARED_DUMPING_FOLDERS)) continue;
    const dir = getParentDir(p);
    const list = genericByDir.get(dir) ?? [];
    list.push(p);
    genericByDir.set(dir, list);
  }

  const overloadedGenericDirs = Array.from(genericByDir.entries())
    .filter(([, files]) => files.length >= 20)
    .map(([dir, files]) => {
      const roles = new Set<string>();
      const features = new Set<string>();
      for (const f of files) {
        const diag = inferredByPath.get(f);
        if (diag?.componentRole) roles.add(diag.componentRole);
        const feat = inferFeatureFromPath(f);
        if (feat) features.add(feat);
      }
      return { dir, files, mixedRoles: roles.size >= 2, mixedFeatures: features.size >= 2 };
    })
    .filter((x) => (x.mixedRoles || x.mixedFeatures) && (overuseRatio > GENERIC_FOLDER_OVERUSE_RATIO || x.files.length >= 25));

  if (overloadedGenericDirs.length) {
    const allAffected = Array.from(new Set(overloadedGenericDirs.flatMap((x) => x.files).map(normalizePath)));
    const confidence: StructureConcernConfidence =
      overloadedGenericDirs.some((x) => x.mixedRoles && x.mixedFeatures) ? "high" : "medium";
    const c = createConcern(
      "generic-folder-overuse",
      allAffected,
      "Generic folders (shared, common, ui) have high file count and mixed roles or features. Moving feature-owned components improves clarity.",
      "Feature-specific placement improves cohesion and maintainability. Prefer domain folders over generic ones for clearer ownership.",
      "Move feature-owned components closer to their owning feature. Prefer domain folders over generic ones.",
      confidence,
      "Flagged because folders under shared/common/ui have high file count and mix roles or inferred features."
    );
    if (!shouldSuppressLowConfidence(c)) concerns.push(c);
  }

  // D. Suspicious Placement
  const suspiciousPaths: string[] = [];
  const suspiciousPathToRole = new Map<string, { role: InferredRole; roleConf: number }>();
  for (const p of allPaths) {
    if (isLegitimateSharedUI(p)) continue;
    const diag = inferredByPath.get(p);
    const role = diag?.componentRole;
    const roleConf = diag?.roleConfidence ?? 0;
    if (!role || !FEATURE_SPECIFIC_ROLES.has(role)) continue;
    if (!pathContainsFolder(p, "shared") && !pathContainsFolder(p, "common") && !pathContainsFolder(p, "ui")) continue;

    let signals = 1;
    if (roleConf >= 0.6) signals += 1;
    if (PAGE_LIKE_ROLES.has(role)) signals += 1;
    else if ((role === "detail" || role === "list") && roleConf >= 0.7) signals += 1;

    if (signals >= 2) {
      suspiciousPaths.push(p);
      suspiciousPathToRole.set(p, { role, roleConf });
    }
  }

  if (suspiciousPaths.length) {
    const signalCount = suspiciousPaths.length;
    const confidence: StructureConcernConfidence = signalCount >= 5 ? "high" : signalCount >= 3 ? "medium" : "low";

    const suspiciousPlacementDetails: SuspiciousPlacementDetail[] = suspiciousPaths.map((p) => {
      const diag = inferredByPath.get(p);
      const roleInfo = suspiciousPathToRole.get(p);
      const role = roleInfo?.role ?? diag?.componentRole ?? "container";
      const likelyOwningFeatureRaw = inferFeatureFromPath(p);
      const likelyOwningFeature = likelyOwningFeatureRaw ? normalizeFeatureName(likelyOwningFeatureRaw) : null;

      const segs = getPathSegments(p);
      const sharedIdx = segs.findIndex((s) => ["shared", "common", "ui"].includes(s.toLowerCase()));
      const currentLocation =
        sharedIdx >= 0 ? segs.slice(Math.max(0, sharedIdx - 1), segs.length).join("/") : segs.slice(-3).join("/") || p;

      const whySuspicious = `Identified as ${role}-like component under shared/common/ui rather than a clear owning feature.`;
      const suggestedMoveDirection = likelyOwningFeature
        ? `Move to features/${likelyOwningFeature}/components or the owning feature folder.`
        : "Move to the owning feature folder. Reserve shared for reusable primitives only.";

      return {
        path: p,
        currentLocation: currentLocation || p,
        likelyOwningFeature,
        whySuspicious,
        suggestedMoveDirection,
        dominantIssue: diag?.dominantIssue,
      };
    });

    const refactorOptions: RefactorOption[] = [
      {
        id: "move-to-feature",
        label: "Move to owning feature",
        description: "Relocate the component into its owning feature folder. Improves cohesion and discoverability.",
        whenToUse: "When the component is clearly owned by a single feature.",
      },
      {
        id: "shallow-api",
        label: "Keep public API shallow",
        description: "If keeping the component in shared, expose a minimal public API. Delegate feature logic to hooks/services.",
        whenToUse: "When the component must stay in shared for reuse across features.",
      },
      {
        id: "wrapper-only",
        label: "Leave wrapper in shared only if truly reusable",
        description: "Only keep a thin wrapper in shared if it is genuinely reusable. Move feature-specific logic out.",
        whenToUse: "When the component has both reusable and feature-specific parts.",
      },
    ];

    const c = createConcern(
      "suspicious-placement",
      suspiciousPaths,
      "Feature-owned components under shared folders can blur ownership. Moving them improves maintainability.",
      "Clear ownership makes changes safer and easier to reason about.",
      "Move feature-owned UI back into its owning feature folder. Reserve shared folders for reusable primitives only.",
      confidence,
      "Flagged because page/container-like components appear under shared/common areas rather than a clear owning feature.",
      { suspiciousPlacementDetails, refactorOptions }
    );
    if (!shouldSuppressLowConfidence(c)) concerns.push(c);
  }

  // E. Feature Boundary Blur
  const blurPaths: string[] = [];
  for (const p of allPaths) {
    const lower = p.toLowerCase();
    for (const [a, b] of FEATURE_BOUNDARY_PAIRS) {
      const aIdx = lower.indexOf(a);
      const bIdx = lower.indexOf(b);
      if (aIdx < 0 || bIdx < 0) continue;
      const minIdx = Math.min(aIdx, bIdx);
      const maxIdx = Math.max(aIdx, bIdx);
      const segment = lower.substring(minIdx, maxIdx + Math.max(a.length, b.length));
      if (segment.includes("/") && segment.includes(a) && segment.includes(b)) {
        blurPaths.push(p);
        break;
      }
      if (/\badmin[-_]?public\b|\bpublic[-_]?admin\b|\badminpublic\b|\bpublicadmin\b/i.test(lower)) {
        blurPaths.push(p);
        break;
      }
    }
  }
  if (blurPaths.length) {
    const c = createConcern(
      "feature-boundary-blur",
      blurPaths,
      "Path structure suggests admin/public or cross-feature ownership may be mixed. Review for clearer boundaries. This is a review signal, not a confirmed boundary violation.",
      "Clear boundaries improve maintainability and make access control easier to reason about.",
      "Separate admin/public structures when ownership becomes unclear. Ensure clear path-based boundaries.",
      "low",
      "Flagged because path structure suggests admin/public or cross-feature ownership is mixed in ways that may deserve review."
    );
    if (!shouldSuppressLowConfidence(c)) concerns.push(c);
  }

  // F. Folder Density
  const denseDirs = Array.from(byParentDir.entries())
    .filter(([, files]) => files.length >= FOLDER_DENSITY_THRESHOLD)
    .filter(([dir]) => getPathSegments(dir).some((s) => SHARED_DUMPING_FOLDERS.has(s.toLowerCase())));

  if (denseDirs.length) {
    const allAffected = Array.from(new Set(denseDirs.flatMap(([, files]) => files).map(normalizePath)));
    concerns.push(
      createConcern(
        "folder-density-concern",
        allAffected,
        "Shared/common folders with many sibling components may benefit from sub-organization.",
        "Subfolders or grouping can improve clarity and make navigation easier.",
        "Split overloaded folders into subfolders or domain-based groups.",
        "medium",
        "Flagged because these shared/common folders have 15+ sibling components."
      )
    );
  }

  const filteredConcerns = concerns.filter((c) => !shouldSuppressLowConfidence(c));
  const totalConcerns = filteredConcerns.reduce((sum, c) => sum + (c.affectedCount ?? 0), 0);
  const mostCommon =
    filteredConcerns.length > 0
      ? (filteredConcerns.reduce((best, c) => (c.affectedCount > (best?.affectedCount ?? 0) ? c : best)) as StructureConcern)
      : undefined;

  const highConfidenceCount = filteredConcerns.filter((c) => c.confidence === "high").length;
  const allAffectedPaths = filteredConcerns.flatMap((c) => c.affectedPaths ?? []);
  const globalAreaCounts = computeAreaCounts(allAffectedPaths).filter((e) => e.area !== "other");
  const mostAffectedArea = globalAreaCounts.length ? globalAreaCounts[0]!.area : undefined;
  const mostCommonShare = mostCommon && totalConcerns > 0 ? mostCommon.affectedCount / totalConcerns : undefined;

  const insightSentence = mostCommon
    ? `Most structure issues are ${(mostCommon.concernType || "").replace(/-/g, " ")}${mostAffectedArea ? ` in ${mostAffectedArea} areas` : ""}.`
    : undefined;

  return {
    concerns: filteredConcerns,
    totalConcerns,
    categoryCount: filteredConcerns.length,
    mostCommonType: mostCommon?.concernType,
    mostCommonShare,
    highConfidenceCount,
    mostAffectedArea,
    primaryStructuralSmell: mostCommon?.concernType,
    insightSentence,
  };
}

