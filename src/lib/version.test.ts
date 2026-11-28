import { test } from "node:test";
import assert from "node:assert/strict";
import { isMajor } from "./version.ts";

test("isMajor: only X.0.0 with X >= 1", () => {
  for (const v of ["1.0.0", "2.0.0", "10.0.0"])
    assert.equal(isMajor(v), true, v);
  for (const v of [
    "0.3.1",
    "0.1.0",
    "0.0.0",
    "1.0.1",
    "1.1.0",
    "1.0",
    "01.0.0",
    "1.0.0-beta",
  ])
    assert.equal(isMajor(v), false, v);
});
