import { strict as assert } from "node:assert";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { findReactProjects } from "./react-workspace-reader";

console.log("react/workspace/react-workspace-reader");

function test(name: string, fn: () => void): void {
  try {
    fn();
    console.log(`  ✓ ${name}`);
  } catch (e) {
    console.error(`  ✗ ${name}`);
    throw e;
  }
}

function writeJson(p: string, v: unknown): void {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(v, null, 2), "utf-8");
}

test("findReactProjects detects root react dependency", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "modulens-react-ws-"));
  writeJson(path.join(tmp, "package.json"), { name: "root", dependencies: { react: "^18.0.0" } });
  fs.mkdirSync(path.join(tmp, "src"), { recursive: true });

  const projects = findReactProjects(tmp);
  assert.strictEqual(projects.length, 1);
  assert.strictEqual(projects[0]?.packageRootAbsolute, tmp);
  assert.ok(projects[0]?.detectedBy.includes("root-package-json-react-dependency"));
  assert.ok(projects[0]?.sourceRoots.some((r) => r.endsWith(path.sep + "src")));
});

test("findReactProjects detects workspace packages with react dependency", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "modulens-react-wsmono-"));
  writeJson(path.join(tmp, "package.json"), {
    name: "mono",
    workspaces: ["packages/*"],
  });
  writeJson(path.join(tmp, "packages/app/package.json"), {
    name: "app",
    dependencies: { react: "^18.0.0" },
  });
  fs.mkdirSync(path.join(tmp, "packages/app/src"), { recursive: true });

  const projects = findReactProjects(tmp);
  assert.strictEqual(projects.length, 1);
  assert.ok(projects[0]?.packageRootAbsolute.endsWith(path.join("packages", "app")));
  assert.ok(projects[0]?.detectedBy.includes("workspace-package-json-react-dependency"));
});

