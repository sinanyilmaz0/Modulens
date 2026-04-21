import { strict as assert } from "node:assert";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { findComponents } from "./component-analyzer";

console.log("component-analyzer");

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

test("discovers components via legacy suffix and via @Component decorator", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "modulens-test-"));
  try {
    const srcDir = path.join(tmpDir, "src");
    fs.mkdirSync(srcDir, { recursive: true });

    const legacy = path.join(srcDir, "legacy.component.ts");
    fs.writeFileSync(legacy, `export class Legacy {}`, "utf-8");

    const modern = path.join(srcDir, "modern.ts");
    fs.writeFileSync(
      modern,
      `
import { Component } from "@angular/core";

@Component({ selector: "x", template: "" })
export class Modern {}
`,
      "utf-8"
    );

    const spec = path.join(srcDir, "ignored.spec.ts");
    fs.writeFileSync(
      spec,
      `
import { Component } from "@angular/core";
@Component({ selector: "x", template: "" })
export class IgnoredSpec {}
`,
      "utf-8"
    );

    const result = await findComponents(tmpDir, "src");
    const normalized = result.map((p) => path.normalize(p));

    assert.ok(normalized.includes(path.normalize(legacy)), "should include legacy .component.ts");
    assert.ok(normalized.includes(path.normalize(modern)), "should include decorator-discovered component");
    assert.ok(!normalized.includes(path.normalize(spec)), "should ignore .spec.ts even if decorated");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

