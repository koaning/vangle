import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { themeCss, widgetJs } from "../site/widget.js";

const file = join(mkdtempSync(join(tmpdir(), "vangle-")), "widget.mjs");
writeFileSync(file, widgetJs());
const widget = await import(pathToFileURL(file));
const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

// Just enough of a DOM for the glue: a <t-scope> is an object with a scope,
// whose <script> blocks are found with a regular expression.
const SCRIPT = /<script([^>]*)>([\s\S]*?)<\/script>/g;
globalThis.document = {
  getElementById: () => null,
  head: { append() {} },
  createElement: () => ({
    scope: new widget.Scope(),
    innerHTML: "",
    querySelectorAll() {
      return [...this.innerHTML.matchAll(SCRIPT)].map(([, attrs, text]) => ({ type: attrs.match(/type="([^"]*)"/)?.[1] ?? "", text }));
    },
  }),
};

// An anywidget model. python(name, v) is a change that comes from Python.
function fakeModel(state) {
  const handlers = {};
  const sent = [];
  let dirty = {};
  return {
    sent,
    get: (k) => state[k],
    set: (k, v) => ((state[k] = v), (dirty[k] = v)),
    save_changes: () => (sent.push(dirty), (dirty = {})),
    on: (e, f) => (handlers[e] ??= []).push(f),
    off: (e, f) => (handlers[e] = handlers[e].filter((g) => g !== f)),
    python(k, v) {
      state[k] = v;
      for (const f of handlers[`change:${k}`] ?? []) f();
    },
  };
}

function mount(state) {
  const model = fakeModel({ markdown: "", throttle_ms: 30, ...state });
  let host;
  const el = { replaceChildren: (h) => (host = h) };
  const stop = widget.default.render({ model, el });
  return { model, scope: host.scope, host, stop };
}

test("the widget bundle is one valid ES module with a default export", () => {
  execFileSync(process.execPath, ["--check", file]);
  assert.equal(typeof widget.default.render, "function");
});

test("the Markdown is rendered inside the widget's own scope", () => {
  const { host, stop } = mount({ markdown: "Hi *there*", expose: [] });
  assert.equal(host.innerHTML, "<p>Hi <em>there</em></p>");
  stop();
});

test("page changes reach Python, throttled, and the last one always arrives", async () => {
  const { model, scope, stop } = mount({ expose: ["w"], w: null });
  scope.set("w", 1);
  await tick();
  assert.deepEqual(model.sent, [{ w: 1 }]);
  for (const v of [2, 3, 4]) {
    scope.preview("w", v); // a drag in progress
    await tick();
  }
  assert.equal(model.sent.length, 1);
  await tick(50);
  assert.deepEqual(model.sent, [{ w: 1 }, { w: 4 }]);
  stop();
});

test("Python changes set the page variable and come back once, for marimo", async () => {
  const { model, scope, stop } = mount({ expose: ["w"], w: null, _rev: 0 });
  scope.set("w", 1);
  await tick(50);
  model.python("w", 10);
  assert.equal(scope.peek("w"), 10);
  await tick(50);
  assert.deepEqual(model.sent, [{ w: 1 }, { w: 10, _rev: 1 }]);
  model.python("w", 10); // no change: nothing to send
  await tick(50);
  assert.equal(model.sent.length, 2);
  stop();
});

test("Python's starting values win over the page's", () => {
  const { scope, stop } = mount({ expose: ["w"], w: 7 });
  assert.equal(scope.peek("w"), 7);
  assert.equal(scope.slot("w").initialized, true);
  stop();
});

test("formulas are read-only from Python: the value snaps back", async () => {
  const warn = console.warn;
  console.warn = () => {};
  const { model, scope, stop } = mount({ expose: ["a", "twice"], a: null, twice: null });
  scope.set("a", 2);
  scope.define("twice", "a * 2");
  await tick(50);
  model.python("twice", 100);
  await tick(50);
  console.warn = warn;
  assert.equal(scope.peek("twice"), 4);
  assert.equal(model.get("twice"), 4);
  stop();
});

test("page scripts run with the widget's scope, and can build values for Python", async () => {
  const markdown = [
    '<t-num name="k">2</t-num>',
    "",
    "<script>",
    '  scope.define("xs", () => [1, 2, 3].map((v) => v * scope.get("k")));',
    "</script>",
    "",
    '<script type="text/plain">{ not: "run" }</script>',
  ].join("\n");
  const { model, scope, stop } = mount({ markdown, expose: ["k", "xs"], k: null, xs: null });
  scope.set("k", 2); // what the <t-num> would do
  await tick(50);
  assert.deepEqual(model.get("xs"), [2, 4, 6]);
  scope.set("k", 10);
  await tick(50);
  assert.deepEqual(model.get("xs"), [10, 20, 30]);
  stop();
});

test("the widget follows a theme marked on <body>, as marimo does", () => {
  const css = themeCss();
  assert.match(css, /body\[data-theme="light"\] \{[^}]*--tangle-accent: #246bce;/);
  assert.match(css, /body\[data-theme="dark"\] \{[^}]*--tangle-accent: #75a7ff;/);
});

test("a new throttle_ms from Python applies to the next wait", async () => {
  const { model, scope, stop } = mount({ expose: ["w"], w: null, throttle_ms: 200 });
  model.python("throttle_ms", 200);
  scope.set("w", 1);
  await tick();
  scope.set("w", 2);
  await tick(60);
  assert.equal(model.sent.length, 1); // still waiting out the 200 ms
  await tick(200);
  assert.deepEqual(model.sent.at(-1), { w: 2 });
  model.python("throttle_ms", 0);
  await tick(250); // the wait that had already started still runs its 200 ms
  scope.set("w", 3);
  await tick(5);
  scope.set("w", 4);
  await tick(5);
  assert.deepEqual(model.sent.slice(-2), [{ w: 3 }, { w: 4 }]);
  stop();
});
