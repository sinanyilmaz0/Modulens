import { glob } from "glob";
import * as path from "path";
import { findFilesWithAngularClassDecorators } from "../discovery/decorator-file-discovery";

export async function findLifecycleTargets(
  workspacePath: string,
  sourceRoot: string
): Promise<string[]> {
  const pattern = path
    .join(sourceRoot, "**/*.{component,directive}.ts")
    .replace(/\\/g, "/");

  const files = await glob(pattern, {
    cwd: workspacePath,
    absolute: true,
    ignore: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.angular/**",
      "**/.nx/**",
      "**/.vite/**",
      "**/.turbo/**",
      "**/coverage/**",
      "**/out-tsc/**",
    ],
  });

  const decoratorFiles = await findFilesWithAngularClassDecorators(
    workspacePath,
    sourceRoot,
    ["Component", "Directive"]
  );

  return Array.from(new Set([...files, ...decoratorFiles]));
}
