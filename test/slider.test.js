import { test } from "node:test";
import assert from "node:assert/strict";
import { Scope } from "../src/core/scope.js";
import { declareMeta } from "../src/core/element.js";
import { glideAt, easeInOut, startGlide, parseEasing, cubicBezier } from "../src/core/glide.js";
import { SliderElement } from "../src/core/slider.js";

test("glide: starts at from, ends on the target, and eases in and out", () => {
  assert.equal(glideAt(0, 100, 0, 600), 0);
  assert.equal(glideAt(0, 100, 600, 600), 100);
  assert.equal(glideAt(0, 100, 900, 600), 100);
  assert.equal(glideAt(0, 100, 300, 600), 50);
  // Slow to leave and slow to arrive: the first and last tenth cover little ground.
  assert.ok(glideAt(0, 100, 60, 600) < 1);
  assert.ok(glideAt(0, 100, 540, 600) > 99);
  let last = -1;
  for (let t = 0; t <= 600; t += 10) {
    const p = glideAt(0, 100, t, 600);
    assert.ok(p >= last, `monotonic at ${t}`);
    last = p;
  }
  assert.equal(easeInOut(0), 0);
  assert.equal(easeInOut(1), 1);
});

test("glide: a duration of 0 lands at once", () => {
  assert.equal(glideAt(3, 7, 0, 0), 7);
  const frames = [];
  let done = false;
  startGlide({ from: [3], to: [7], duration: 0, frame: (v) => frames.push(v), done: () => (done = true) });
  assert.deepEqual(frames, [[7]]);
  assert.ok(done);
});

test("glide: a target that moves mid-glide is where it lands", () => {
  const queue = [];
  globalThis.requestAnimationFrame = (fn) => queue.push(fn);
  globalThis.cancelAnimationFrame = () => {};
  try {
    const start = performance.now();
    const frames = [];
    let done = false;
    const g = startGlide({ from: [0], to: [100], duration: 600, frame: (v) => frames.push(v[0]), done: () => (done = true) });
    queue.shift()(start + 300);
    g.retarget([40]);
    queue.shift()(start + 450);
    queue.shift()(start + 700);
    assert.equal(frames.at(-1), 40);
    assert.ok(done);
    assert.equal(queue.length, 0);
  } finally {
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  }
});

// Just enough of an element for the slider's gestures: a 100px-wide track at x = 0..100.
function slider(scope, attrs = {}, axes = [{ name: "v", dir: "x" }]) {
  const props = {};
  const el = Object.assign(new SliderElement(), {
    _axes: axes,
    _keys: axes.map((a) => `${scope.id}:${a.name}`).join(" "),
    _area: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }) },
    _thumb: {},
    getAttribute: (key) => attrs[key] ?? null,
    hasAttribute: (key) => key in attrs,
    style: { setProperty: (key, value) => (props[key] = value) },
    classList: { add() {}, remove() {}, toggle() {} },
    focus() {},
    setPointerCapture() {},
  });
  Object.defineProperty(el, "scope", { value: scope });
  return { el, props };
}

const pointer = (x, y = 0, path = []) => ({
  pointerType: "mouse",
  button: 0,
  pointerId: 1,
  clientX: x,
  clientY: y,
  preventDefault() {},
  composedPath: () => path,
});

test("t-slider: a click glides the value there and commits it, keeping previous", () => {
  const scope = new Scope();
  declareMeta(scope, "v", { min: 0, max: 10, step: 1 }, 2);
  scope.trackPrevious("v", "was");
  const { el, props } = slider(scope, { duration: "0" });
  el.onPress(pointer(70));
  assert.equal(scope.peek("v"), 7);
  assert.equal(scope.peek("was"), 2, "previous waits for the gesture to end");
  el.onRelease(pointer(70));
  assert.equal(scope.peek("v"), 7);
  assert.equal(scope.peek("was"), 2);
  assert.equal(props["--tangle-x"], "0.7");
  el.onPress(pointer(30));
  el.onRelease(pointer(30));
  assert.equal(scope.peek("v"), 3);
  assert.equal(scope.peek("was"), 7);
});

test("t-slider: values snap to the step and stay in range", () => {
  const scope = new Scope();
  declareMeta(scope, "v", { min: 0, max: 1, step: 0.25 }, 0);
  const { el } = slider(scope, { duration: "0" });
  el.onPress(pointer(40));
  assert.equal(scope.peek("v"), 0.5);
  el.onMove(pointer(500));
  assert.equal(scope.peek("v"), 1);
  el.onMove(pointer(-50));
  assert.equal(scope.peek("v"), 0);
  el.onRelease(pointer(-50));
});

test("t-slider: grabbing the thumb drags from where it was grabbed, without a jump", () => {
  const scope = new Scope();
  declareMeta(scope, "v", { min: 0, max: 100 }, 50);
  const thumb = {};
  const { el } = slider(scope, { duration: "600" });
  el._thumb = thumb;
  el.onPress(pointer(53, 0, [thumb]));
  assert.equal(scope.peek("v"), 50);
  el.onMove(pointer(63));
  assert.equal(scope.peek("v"), 60);
  el.onRelease(pointer(63));
  assert.equal(scope.peek("v"), 60);
});

test("t-slider: the arrow keys step at once, Shift by ten", () => {
  const scope = new Scope();
  declareMeta(scope, "v", { min: 0, max: 100, step: 2 }, 50);
  const { el } = slider(scope);
  const key = (k, shiftKey = false) => el.onKey({ key: k, shiftKey, preventDefault() {} });
  key("ArrowRight");
  assert.equal(scope.peek("v"), 52);
  key("ArrowDown", true);
  assert.equal(scope.peek("v"), 32);
  const frames = [];
  globalThis.requestAnimationFrame = (fn) => frames.push(fn);
  globalThis.cancelAnimationFrame = () => {};
  try {
    key("Home"); // glides there, so it hasn't moved before the first frame
    assert.equal(scope.peek("v"), 32);
    assert.equal(frames.length, 1);
    frames[0](performance.now() + 1000);
    assert.equal(scope.peek("v"), 0);
  } finally {
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  }
});

test("t-slider2d: x grows to the right and y grows upward", () => {
  const scope = new Scope();
  declareMeta(scope, "a", { min: 0, max: 10 }, 0);
  declareMeta(scope, "b", { min: -1, max: 1, step: 0.1 }, 0);
  const { el } = slider(scope, { duration: "0" }, [
    { name: "a", dir: "x" },
    { name: "b", dir: "y" },
  ]);
  el.onPress(pointer(20, 25));
  el.onRelease(pointer(20, 25));
  assert.equal(scope.peek("a"), 2);
  assert.equal(scope.peek("b"), 0.5);
});

test("t-slider: with smooth, the values on the way are finer than the step, and it lands on one", () => {
  const scope = new Scope();
  declareMeta(scope, "v", { min: 0, max: 10, step: 1 }, 0);
  const { el } = slider(scope, { duration: "600", smooth: "" });
  el._thumb = {};
  el.onPress(pointer(0, 0, [el._thumb])); // grab the thumb: a drag, no glide
  el.onMove(pointer(43.7));
  assert.equal(scope.peek("v"), 4.37);
  el.onRelease(pointer(43.7));
  assert.equal(scope.peek("v"), 4);
});

test("t-slider: without smooth, a drag only passes through steps", () => {
  const scope = new Scope();
  declareMeta(scope, "v", { min: 0, max: 10, step: 1 }, 0);
  const { el } = slider(scope, { duration: "600" });
  el._thumb = {};
  el.onPress(pointer(0, 0, [el._thumb]));
  el.onMove(pointer(43.7));
  assert.equal(scope.peek("v"), 4);
  el.onRelease(pointer(43.7));
});

test("t-slider: a glide lands on a step, with smooth too", () => {
  const scope = new Scope();
  declareMeta(scope, "v", { min: 0, max: 10, step: 2 }, 0);
  const { el } = slider(scope, { duration: "0", smooth: "" });
  el.onPress(pointer(73));
  el.onRelease(pointer(73));
  assert.equal(scope.peek("v"), 8);
});

test("t-slider: without a min, the track starts at 0", () => {
  const scope = new Scope();
  declareMeta(scope, "v", { max: 10 }, 2);
  const { el, props } = slider(scope);
  el.show(el.current());
  assert.equal(props["--tangle-x"], "0.2");
});

test("easing: names and cubic-bezier, like CSS", () => {
  for (const name of ["ease-in-out", "ease-in", "ease-out", "ease-out-back", "ease", "linear", " Ease-Out "]) {
    const ease = parseEasing(name);
    assert.ok(ease, name);
    assert.equal(ease(0), 0);
    assert.equal(ease(1), 1);
  }
  assert.equal(parseEasing("linear")(0.3), 0.3);
  assert.ok(parseEasing("ease-out")(0.2) > 0.4, "ease-out leaves fast");
  assert.ok(parseEasing("ease-in")(0.2) < 0.05, "ease-in leaves slowly");
  // cubic-bezier(0, 0, 1, 1) is a straight line.
  assert.ok(Math.abs(parseEasing("cubic-bezier(0, 0, 1, 1)")(0.37) - 0.37) < 1e-4);
  // CSS's ease at the halfway mark is about 0.8024.
  assert.ok(Math.abs(cubicBezier(0.25, 0.1, 0.25, 1)(0.5) - 0.8024) < 1e-3);
  // A y above 1 overshoots, then settles on the target.
  const back = parseEasing("cubic-bezier(0.3, 1.6, 0.6, 1)");
  assert.ok(Math.max(...[0.5, 0.6, 0.7, 0.8].map(back)) > 1);
  assert.equal(back(1), 1);
  for (const bad of ["bounce", "cubic-bezier(1, 2)", "cubic-bezier(2, 0, 0.5, 1)", ""]) {
    assert.equal(parseEasing(bad), null, bad);
  }
});

test("glide: follows the easing it's given", () => {
  assert.equal(glideAt(0, 100, 300, 600, parseEasing("linear")), 50);
  assert.ok(glideAt(0, 100, 150, 600, parseEasing("ease-out")) > 50);
});
