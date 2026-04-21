import { glob } from "glob";
import * as fs from "fs";
import * as path from "path";
import * as ts from "typescript";

export interface DecoratorDiscoveryOptions {
  /**
   * Paths (workspace-relative) to ignore while globbing.
   * These are passed directly to `glob({ ignore })`.
   */
  ignore?: string[];
}

const DEFAULT_GLOB_IGNORES = [
  "**/node_modules/**",
  "**/dist/**",
  "**/.angular/**",
  "**/.nx/**",
  "**/.vite/**",
  "**/.turbo/**",
  "**/coverage/**",
  "**/out-tsc/**",
];

const DEFAULT_FILE_EXCLUDES = [
  /\.d\.ts$/i,
  /\.spec\.ts$/i,
  /\.test\.ts$/i,
  /\.stories\.ts$/i,
];

export async function findFilesWithAngularClassDecorators(
  workspacePath: string,
  sourceRoot: string,
  decoratorNames: string[],
  options: DecoratorDiscoveryOptions = {}
): Promise<string[]> {
  const decoratorSet = new Set(decoratorNames);
  if (decoratorSet.size === 0) return [];

  const ignore = options.ignore ?? DEFAULT_GLOB_IGNORES;
  const pattern = path.join(sourceRoot, "**/*.ts").replace(/\\/g, "/");

  const tsFiles = await glob(pattern, {
    cwd: workspacePath,
    absolute: true,
    ignore,
  });

  const results: string[] = [];

  for (const filePath of tsFiles) {
    const base = path.basename(filePath);
    if (DEFAULT_FILE_EXCLUDES.some((re) => re.test(base))) {
      continue;
    }

    let content: string;
    try {
      content = fs.readFileSync(filePath, "utf-8");
    } catch {
      continue;
    }

    // Cheap prefilter: avoid AST parse when nothing matches.
    const hasAnyName = decoratorNames.some((n) => content.includes(n));
    if (!hasAnyName) continue;

    const sourceFile = ts.createSourceFile(
      filePath,
      content,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TS
    );

    if (containsDecoratedClass(sourceFile, decoratorSet)) {
      results.push(filePath);
    }
  }

  return Array.from(new Set(results));
}

function containsDecoratedClass(
  sourceFile: ts.SourceFile,
  decoratorNames: Set<string>
): boolean {
  let found = false;

  sourceFile.forEachChild((node) => {
    if (found || !ts.isClassDeclaration(node)) {
      return;
    }

    const decorators = ts.canHaveDecorators(node) ? ts.getDecorators(node) ?? [] : [];
    for (const decorator of decorators) {
      const expr = decorator.expression;
      if (!ts.isCallExpression(expr)) continue;

      const callee = expr.expression;
      const name =
        ts.isIdentifier(callee)
          ? callee.text
          : ts.isPropertyAccessExpression(callee)
            ? callee.name.text
            : undefined;

      if (name && decoratorNames.has(name)) {
        found = true;
        return;
      }
    }
  });

  return found;
}

