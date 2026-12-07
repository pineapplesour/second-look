// The service worker is not loaded by the other tests, so check that it at least parses.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
test("service worker parses", () => {
  assert.doesNotThrow(() => execFileSync(process.execPath, ["--check", new URL("../site/sw.js", import.meta.url).pathname]));
});
