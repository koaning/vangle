import { test } from "node:test";
import assert from "node:assert/strict";
import { placePanel } from "../src/core/popover.js";
import { popoverTrigger } from "../src/elements/t-popover.js";

const VIEW = { width: 800, height: 600 };
const box = (left, top, width, height) => ({ left, top, right: left + width, bottom: top + height });
const SIZE = { width: 200, height: 100 };

test("placePanel: below the anchor, centered on it", () => {
  assert.deepEqual(placePanel(box(390, 100, 20, 20), SIZE, VIEW), { left: 300, top: 126, side: "bottom" });
});

test("placePanel: flips to the other side when there's more room there", () => {
  assert.equal(placePanel(box(390, 550, 20, 20), SIZE, VIEW).side, "top");
  assert.equal(placePanel(box(390, 550, 20, 20), SIZE, VIEW).top, 550 - 6 - 100);
  assert.equal(placePanel(box(700, 300, 20, 20), SIZE, VIEW, "right").side, "left");
  // Neither side has room: it stays on the side with more.
  assert.equal(placePanel(box(390, 40, 20, 20), { width: 200, height: 590 }, VIEW, "top").side, "bottom");
});

test("placePanel: kept inside the window across, but follows the anchor along", () => {
  assert.equal(placePanel(box(0, 100, 20, 20), SIZE, VIEW).left, 8);
  assert.equal(placePanel(box(790, 100, 10, 20), SIZE, VIEW).left, 800 - 200 - 8);
  assert.equal(placePanel(box(100, 0, 20, 20), SIZE, VIEW, "right").top, 8);
  // Scrolled up out of view: the popover goes with it.
  assert.equal(placePanel(box(390, -300, 20, 20), SIZE, VIEW).top, -274);
});

test("placePanel: an unknown side means bottom", () => {
  assert.equal(placePanel(box(390, 100, 20, 20), SIZE, VIEW, "middle").side, "bottom");
});

test("popoverTrigger: for beats a slotted label beats the label attribute", () => {
  assert.deepEqual(popoverTrigger({ for: "x", label: "word" }), { kind: "for", id: "x" });
  assert.deepEqual(popoverTrigger({ label: "serial fraction" }), { kind: "label", text: "serial fraction", slotted: false, corner: null });
  assert.deepEqual(popoverTrigger({ label: "ⓘ", slotted: true }), { kind: "label", text: "", slotted: true, corner: null });
});

test("popoverTrigger: a single character in the text is still a label, not an icon", () => {
  assert.deepEqual(popoverTrigger({ label: "†" }), { kind: "label", text: "†", slotted: false, corner: null });
});

test("popoverTrigger: a corner is an ⓘ unless there's a label", () => {
  assert.deepEqual(popoverTrigger({ corner: "top-right" }), { kind: "label", text: "ⓘ", slotted: false, corner: "top-right" });
  assert.equal(popoverTrigger({ corner: "bottom-left", label: "?" }).text, "?");
  assert.equal(popoverTrigger({ corner: "middle" }).badCorner, true);
  assert.equal(popoverTrigger({ corner: "middle" }).corner, null);
});

test("popoverTrigger: with nothing to show, it's missing and falls back to an ⓘ", () => {
  assert.deepEqual(popoverTrigger(), { kind: "label", text: "ⓘ", slotted: false, corner: null, missing: true });
  assert.equal(popoverTrigger({ for: null, label: "" }).missing, true);
});
