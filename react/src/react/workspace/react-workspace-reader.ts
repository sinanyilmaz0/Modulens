import * as fs from "fs";
import * as path from "path";
import { globSync } from "glob";

type PackageJson = {
  name?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  workspaces?: string[] | { packages?: string[] };
};

export interface ReactWorkspaceProject {
  packageRootAbsolute: string;
  packageName?: string;
  detectedBy: string[];
  sourceRoots: string[];
}

function safeReadJsonFile<T>(filePath: string): T | null {
  try {
    const raw = fs.readFileSync(filePath, "utf-8");
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function hasReactDependency(pkg: PackageJson | null): boolean {
  if (!pkg) return false;
  const deps = {
    ...pkg.dependencies,
    ...pkg.devDependencies,
    ...pkg.peerDependencies,
  };
  return typeof deps.react === "string";
}

function getReactSignals(pkg: PackageJson | null, packageRootAbsolute: string): string[] {
  const signals: string[] = [];
  if (!pkg) return signals;
  const deps = {
    ...pkg.dependencies,
    ...pkg.devDependencies,
    ...pkg.peerDependencies,
  };

  if (typeof deps.react === "string") signals.push("package-json-react-dependency");
  if (typeof deps.next === "string") signals.push("package-json-nextjs-dependency");
  if (typeof deps["react-scripts"] === "string") signals.push("package-json-cra-react-scripts");
  if (typeof deps.vite === "string") signals.push("package-json-vite-dependency");
  if (typeof deps["@vitejs/plugin-react"] === "string") signals.push("package-json-vite-react-plugin");

  const configChecks: Array<[string, string]> = [
    ["next.config.js", "next-config-js"],
    ["next.config.mjs", "next-config-mjs"],
    ["next.config.ts", "next-config-ts"],
    ["vite.config.js", "vite-config-js"],
    ["vite.config.mjs", "vite-config-mjs"],
    ["vite.config.ts", "vite-config-ts"],
  ];
  for (const [file, label] of configChecks) {
    const p = path.join(packageRootAbsolute, file);
    try {
      if (fs.existsSync(p)) signals.push(label);
    } catch {
      // ignore
    }
  }

  return signals;
}

function workspacePackageGlobsFromRootPackageJson(rootPkg: PackageJson | null): string[] {
  if (!rootPkg?.workspaces) return [];
  if (Array.isArray(rootPkg.workspaces)) return rootPkg.workspaces;
  if (rootPkg.workspaces && Array.isArray(rootPkg.workspaces.packages)) {
    return rootPkg.workspaces.packages;
  }
  return [];
}

function toGlob(p: string): string {
  return p.replace(/\\/g, "/");
}

function inferSourceRoots(packageRootAbsolute: string): string[] {
  const candidates = ["src", "app", "pages"];
  const found: string[] = [];
  for (const c of candidates) {
    const p = path.join(packageRootAbsolute, c);
    try {
      if (fs.existsSync(p) && fs.statSync(p).isDirectory()) {
        found.push(p);
      }
    } catch {
      // ignore
    }
  }
  if (found.length > 0) return found;
  return [packageRootAbsolute];
}

export function findReactProjects(workspaceRootAbsolute: string): ReactWorkspaceProject[] {
  const rootPackageJsonPath = path.join(workspaceRootAbsolute, "package.json");
  const rootPkg = safeReadJsonFile<PackageJson>(rootPackageJsonPath);

  const projects: ReactWorkspaceProject[] = [];

  // 1) If root itself is a React package, include it.
  if (hasReactDependency(rootPkg)) {
    projects.push({
      packageRootAbsolute: workspaceRootAbsolute,
      packageName: rootPkg?.name,
      detectedBy: [
        "root-package-json-react-dependency",
        ...getReactSignals(rootPkg, workspaceRootAbsolute),
      ],
      sourceRoots: inferSourceRoots(workspaceRootAbsolute),
    });
  }

  // 2) If workspaces exist, expand them.
  const workspaceGlobs = workspacePackageGlobsFromRootPackageJson(rootPkg);
  if (workspaceGlobs.length > 0) {
    const pkgJsonPaths: string[] = [];
    for (const g of workspaceGlobs) {
      const pattern = `${toGlob(g).replace(/\/+$/g, "")}/package.json`;
      const matches = globSync(pattern, {
        cwd: workspaceRootAbsolute,
        nodir: true,
        absolute: true,
        ignore: ["**/node_modules/**", "**/dist/**", "**/.modulens/**"],
      });
      pkgJsonPaths.push(...matches);
    }
    for (const pkgPath of pkgJsonPaths) {
      const pkg = safeReadJsonFile<PackageJson>(pkgPath);
      const packageRoot = path.dirname(pkgPath);
      const signals = getReactSignals(pkg, packageRoot);
      if (signals.length === 0) continue;
      projects.push({
        packageRootAbsolute: packageRoot,
        packageName: pkg?.name,
        detectedBy: ["workspace-package-json-react-dependency", ...signals],
        sourceRoots: inferSourceRoots(packageRoot),
      });
    }
  } else {
    // 3) Fallback: search for package.json files and pick those with react dependency.
    const pkgJsonPaths = globSync("**/package.json", {
      cwd: workspaceRootAbsolute,
      nodir: true,
      absolute: true,
      ignore: [
        "**/node_modules/**",
        "**/dist/**",
        "**/.modulens/**",
        "**/angular/**",
        "**/react/**",
      ],
    });
    for (const pkgPath of pkgJsonPaths) {
      const pkg = safeReadJsonFile<PackageJson>(pkgPath);
      const packageRoot = path.dirname(pkgPath);
      const signals = getReactSignals(pkg, packageRoot);
      if (signals.length === 0) continue;
      projects.push({
        packageRootAbsolute: packageRoot,
        packageName: pkg?.name,
        detectedBy: signals,
        sourceRoots: inferSourceRoots(packageRoot),
      });
    }
  }

  // De-dupe by package root.
  const seen = new Set<string>();
  const unique: ReactWorkspaceProject[] = [];
  for (const p of projects) {
    const key = p.packageRootAbsolute;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(p);
  }

  return unique;
}

