import { test } from "node:test";
import assert from "node:assert/strict";
import { hierarchy, treemapLayout } from "../tangle.js";

const ROWS = [
  { team: "data", project: "pipeline", hours: 12, tickets: 5 },
  { team: "data", project: "dashboards", hours: 6, tickets: 2 },
  { team: "web", project: "search", hours: 4, tickets: 8, owner: "kim" },
  { team: "web", project: "search", hours: 2, tickets: 1 },
];

test("hierarchy: rows group by the path columns, and the same path adds up", () => {
  const root = hierarchy(ROWS, { path: "team project" });
  assert.deepEqual(root.columns, ["hours", "tickets"]);
  assert.deepEqual(root.values, { hours: 24, tickets: 16 });
  const [data, web] = root.children;
  assert.deepEqual([data.name, data.path, data.values], ["data", ["data"], { hours: 18, tickets: 7 }]);
  assert.equal(web.children.length, 1);
  assert.deepEqual(web.children[0].spec.path, ["web", "search"]);
  assert.deepEqual(web.children[0].values, { hours: 6, tickets: 9 });
  assert.deepEqual(web.children[0].spec.data, { owner: "kim" }); // the columns are in values, not repeated in data
  // Colors come from the top-level branch.
  assert.deepEqual([data.color, data.children[1].color, web.color], [1, 1, 2]);
});

test("hierarchy: value picks the size, sep splits a path, and no numbers counts rows", () => {
  assert.equal(hierarchy(ROWS, { path: "team project", size: "tickets" }).value, 16);
  const files = hierarchy([{ f: "src/a.js", kb: "3" }, { f: "src/b/c.js", kb: "4" }], { path: "f", sep: "/", size: "kb" });
  assert.deepEqual(files.children[0].children.map((n) => [n.name, n.value]), [["a.js", 3], ["b", 4]]);
  const counted = hierarchy([{ a: "x" }, { a: "x" }, { a: "y" }], { path: "a" });
  assert.deepEqual(counted.columns, ["count"]);
  assert.deepEqual(counted.children.map((n) => n.value), [2, 1]);
});

test("hierarchy: trees with number or column leaves, and duplicate names", () => {
  const t = hierarchy({ name: "r", children: [{ name: "a", value: { h: 3, c: 1 } }, { name: "a", children: [{ name: "x", value: { h: 2, c: 9 } }], color: "red" }] }, { size: "c" });
  assert.deepEqual(t.columns, ["h", "c"]);
  assert.equal(t.value, 10);
  assert.deepEqual(t.children.map((n) => n.name), ["a", "a-1"]);
  assert.equal(t.children[1].children[0].color, "red");
  assert.equal(hierarchy({ name: "r", children: [{ name: "a", value: 2 }, { name: "b", value: 3 }] }).value, 5);
});

test("hierarchy: bad shapes and values are errors", () => {
  assert.throws(() => hierarchy(ROWS, {}), /path attribute/);
  assert.throws(() => hierarchy(5), /a tree/);
  assert.throws(() => hierarchy({ name: "r", children: [{ name: "a", value: "lots" }] }), /a has value "lots", which isn't a number/);
  assert.throws(() => hierarchy({ name: "r", children: "a" }), /should be an array/);
});

test("treemapLayout: cells fill the box in proportion, and open parents hold their children", () => {
  const root = hierarchy(ROWS, { path: "team project" });
  const cells = treemapLayout(root, 600, 400, 2);
  const top = cells.filter((c) => c.level === 1);
  assert.equal(top.length, 2);
  const area = (c) => (c.x1 - c.x0) * (c.y1 - c.y0);
  assert.ok(Math.abs(top.reduce((s, c) => s + area(c), 0) - 600 * 400) < 1e-6);
  assert.ok(Math.abs(area(top[0]) / area(top[1]) - 18 / 6) < 1e-6);
  assert.ok(top.every((c) => c.open));
  for (const c of cells.filter((c) => c.level === 2)) {
    const parent = top.find((p) => p.node.name === c.node.path[0]);
    assert.ok(c.x0 >= parent.x0 && c.x1 <= parent.x1 && c.y0 >= parent.y0 + 18 && c.y1 <= parent.y1);
  }
  // Depth 1 draws only the top level, filled.
  assert.deepEqual(treemapLayout(root, 600, 400, 1).map((c) => [c.node.name, c.open]), [["data", false], ["web", false]]);
});
