import { strict as assert } from "node:assert";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { findLifecycleTargets } from "./lifecycle-file-discovery";

console.log("lifecycle-file-discovery");

function test(name: string, fn: () => void | Promise<void>): void {
  Promise.resolve()
    .then(fn)
    .then(
      () => console.log(`  ✓ ${name}`),
      (e) => {
        console.error(`  ✗ ${name}`);
        throw e;
      }
    );
}

test("discovers lifecycle targets via suffix and via @Component/@Directive decorators", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "modulens-test-"));
  try {
    const srcDir = path.join(tmpDir, "src");
    fs.mkdirSync(srcDir, { recursive: true });

    const legacyComponent = path.join(srcDir, "legacy.component.ts");
    fs.writeFileSync(legacyComponent, `export class Legacy {}`, "utf-8");

    const legacyDirective = path.join(srcDir, "legacy.directive.ts");
    fs.writeFileSync(legacyDirective, `export class LegacyDir {}`, "utf-8");

    const decoratedComponent = path.join(srcDir, "cmp.ts");
    fs.writeFileSync(
      decoratedComponent,
      `
import { Component } from "@angular/core";
@Component({ selector: "x", template: "" })
export class Cmp {}
`,
      "utf-8"
    );

    const decoratedDirective = path.join(srcDir, "dir.ts");
    fs.writeFileSync(
      decoratedDirective,
      `
import { Directive } from "@angular/core";
@Directive({ selector: "[x]" })
export class Dir {}
`,
      "utf-8"
    );

    const ignoredDts = path.join(srcDir, "ignored.d.ts");
    fs.writeFileSync(ignoredDts, `export type X = 1;`, "utf-8");

    const result = await findLifecycleTargets(tmpDir, "src");
    const normalized = result.map((p) => path.normalize(p));

    assert.ok(normalized.includes(path.normalize(legacyComponent)));
    assert.ok(normalized.includes(path.normalize(legacyDirective)));
    assert.ok(normalized.includes(path.normalize(decoratedComponent)));
    assert.ok(normalized.includes(path.normalize(decoratedDirective)));
    assert.ok(!normalized.includes(path.normalize(ignoredDts)));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

