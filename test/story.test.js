import { test } from "node:test";
import assert from "node:assert/strict";
import { clampStep } from "../src/elements/t-story.js";

test("a story's step counts from 1 and stays within its steps", () => {
  assert.equal(clampStep(2, 4), 2);
  assert.equal(clampStep(0, 4), 1);
  assert.equal(clampStep(9, 4), 4);
  assert.equal(clampStep("3", 4), 3);
  assert.equal(clampStep("x", 4), 1);
  assert.equal(clampStep(2.6, 4), 3);
  assert.equal(clampStep(1, 0), 0);
});
