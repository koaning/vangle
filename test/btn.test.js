import { test } from "node:test";
import assert from "node:assert/strict";
import { Scope } from "../src/core/scope.js";
import { TBtn } from "../src/elements/t-btn.js";

// Just enough of an element for <t-btn>'s hover: attributes, classes and events.
function button(attrs = {}) {
  const scope = new Scope();
  const classes = new Set();
  const events = [];
  const btn = Object.assign(new TBtn(), {
    _scope: scope,
    getAttribute: (key) => attrs[key] ?? null,
    hasAttribute: (key) => key in attrs,
    classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) },
    setAttribute: (key, value) => (attrs[`set:${key}`] = value),
    dispatchEvent: (event) => events.push(event),
    flash: () => classes.add("is-recent"),
  });
  return { btn, scope, classes, events };
}

test("t-btn: hovering sets the hover variable, the class and fires t-hover", () => {
  const { btn, scope, classes, events } = button({ hover: "h" });
  btn.setHover(true);
  assert.equal(scope.peek("h"), true);
  assert.ok(classes.has("is-hovered"));
  assert.equal(events.length, 1);
  assert.equal(events[0].type, "t-hover");
  assert.deepEqual(events[0].detail, { hover: true });
  btn.setHover(false);
  assert.equal(scope.peek("h"), false);
  assert.ok(!classes.has("is-hovered"));
  assert.deepEqual(events[1].detail, { hover: false });
});

test("t-btn: t-hover fires only when the hover state changes", () => {
  const { btn, events } = button();
  btn.setHover(true);
  btn.setHover(true); // pointer leaves while the keyboard is still on it
  btn.setHover(false);
  btn.setHover(false);
  assert.deepEqual(events.map((e) => e.detail.hover), [true, false]);
});

test("t-btn: a disabled button is never hovered", () => {
  const { btn, scope, events } = button({ hover: "h", disabled: "" });
  btn.setHover(true);
  assert.equal(scope.peek("h"), undefined);
  assert.equal(events.length, 0);
});

test("t-btn: a named button adds one per press, from the variable's current value", () => {
  const { btn, scope, classes } = button({ name: "seed" });
  scope.set("seed", 7); // declared elsewhere, e.g. <t-var name="seed" value="7">
  btn.press();
  btn.press();
  assert.equal(scope.peek("seed"), 9);
  assert.ok(classes.has("is-recent"));
});

test("t-btn: a toggle flips its variable on each press", () => {
  const { btn, scope } = button({ name: "sound", toggle: "" });
  scope.set("sound", false);
  btn.press();
  assert.equal(scope.peek("sound"), true);
  assert.equal(btn.pressed, true);
  btn.press();
  assert.equal(scope.peek("sound"), false);
});

test("t-btn: a toggle without a name keeps its own state", () => {
  const { btn, classes } = button({ toggle: "" });
  btn.press();
  assert.equal(btn.pressed, true);
  assert.ok(classes.has("is-on"));
  btn.press();
  assert.equal(btn.pressed, false);
  assert.ok(!classes.has("is-on"));
});
