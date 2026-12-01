import { untracked } from "./signals.js";
import { evalWith } from "./scope.js";
import { formatValue } from "./format.js";
import { TangleElement, declareMeta } from "./element.js";
import { isObject } from "../elements/t-graph.js";

// ---------------------------------------------------------------------------
// Trees: the hierarchy that <t-treemap> and <t-nested-table> show, and the base
// class they share. A tree is { name, value, children }, or rows grouped by the
// `path` columns. Both elements put the same things in variables, the focused
// path (name) and the hovered node (hover), so two of them on one variable stay
// in step.
// ---------------------------------------------------------------------------

/** A list attribute: "team project" or "team, project". */
const treeList = (attr) => (attr ?? "").split(/[\s,]+/).filter(Boolean);

const treePathText = (path) => path.join(" / ") || "the root";

/** A leaf's column: that key of a { column: number } value, else the leaf's own key. */
function treeLeafValue(raw, col, path) {
  const v = isObject(raw.value) && col in raw.value ? raw.value[col] : raw[col];
  if (v == null || v === "") return 0;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`${treePathText(path)} has ${col} ${JSON.stringify(v)}, which isn't a number`);
  return n;
}

/** The value columns of a tree: the keys of its { column: number } leaves, else "value". */
function treeColumns(raw, found = new Set()) {
  if (!isObject(raw)) return found;
  if (Array.isArray(raw.children) && raw.children.length) for (const k of raw.children) treeColumns(k, found);
  else if (isObject(raw.value)) for (const k of Object.keys(raw.value)) found.add(k);
  else found.add("value");
  return found;
}

/** Rows grouped into a tree by the path columns. Rows with the same full path add up. */
function treeFromRows(rows, path, columns, sep, size) {
  const pathCols = treeList(path);
  if (!pathCols.length) throw new Error('rows need a path attribute naming the columns to group by, like path="team project"');
  // Without columns, the numeric fields; without those, each row counts as one.
  if (!columns.length) {
    const keys = new Set(rows.flatMap((r) => (isObject(r) ? Object.keys(r) : [])));
    columns = [...keys].filter(
      (k) => !pathCols.includes(k) && rows.some((r) => typeof r?.[k] === "number") && rows.every((r) => r?.[k] == null || typeof r[k] === "number"),
    );
  }
  if (size && !columns.includes(size)) columns = [...columns, size];
  const counting = !columns.length;
  if (counting) columns = ["count"];
  const root = { name: "All", children: [] };
  const index = new Map();
  for (const row of rows) {
    if (!isObject(row)) throw new Error(`a row should be an object, not ${JSON.stringify(row)}`);
    const names = pathCols.flatMap((c) => {
      const v = row[c];
      if (v == null || v === "") return [];
      return sep ? String(v).split(sep).filter(Boolean) : [String(v)];
    });
    if (!names.length) continue;
    let node = root;
    names.forEach((name, i) => {
      const kids = index.get(node) ?? index.set(node, new Map()).get(node);
      let next = kids.get(name);
      const leaf = i === names.length - 1;
      if (!next) {
        next = leaf
          ? { name, value: Object.fromEntries(columns.map((c) => [c, 0])), data: Object.fromEntries(Object.entries(row).filter(([k]) => !pathCols.includes(k) && !columns.includes(k))) }
          : { name, children: [] };
        (node.children ??= []).push(next);
        kids.set(name, next);
      }
      if (leaf && !next.children) {
        for (const c of columns) next.value[c] += counting ? 1 : treeLeafValue(row, c, names);
      }
      node = next;
    });
  }
  return { tree: root, columns };
}

/** A raw node, normalized. Parents add up their children's columns; colors pass down. */
function treeNode(raw, path, columns, size, color) {
  if (!isObject(raw)) throw new Error(`a node should be an object { name, value, children }, not ${JSON.stringify(raw)}`);
  const { children, ...rest } = raw;
  if (children != null && !Array.isArray(children)) throw new Error(`the children of ${treePathText(path)} should be an array`);
  color = raw.color ?? color;
  const values = Object.fromEntries(columns.map((c) => [c, 0]));
  let kids = null;
  if (children?.length) {
    const used = new Set();
    kids = children.map((child, i) => {
      if (!isObject(child)) throw new Error(`a node should be an object { name, value, children }, not ${JSON.stringify(child)}`);
      // Siblings need different names, since a path is made of them: a second "a" is "a-1".
      const base = String(child.name ?? i);
      let name = base;
      for (let k = 1; used.has(name); k++) name = `${base}-${k}`;
      used.add(name);
      return treeNode({ ...child, name }, [...path, name], columns, size, color ?? (path.length === 0 ? i + 1 : undefined));
    });
    for (const k of kids) for (const c of columns) values[c] += k.values[c];
  } else for (const c of columns) values[c] = treeLeafValue(raw, c, path);
  const name = String(raw.name ?? "");
  const value = values[size];
  const spec = { ...rest, name, path, value, values };
  return { key: path.join("\u001f"), name, path, value, values, color, children: kids, spec };
}

/**
 * A tree spec, normalized. The spec is a node { name, value, children, color, data }, where a
 * leaf's value is a number or { column: number }, or an array of rows grouped by the `path`
 * columns (split on `sep` if it's given). `columns` picks the value columns, else they're found;
 * `size` is the one that's `value` (the first column by default). Every node gets its path
 * (its names below the root), `value`, and `values` for all the columns.
 */
export function hierarchy(spec, opts = {}) {
  let columns = treeList(opts.columns);
  let tree;
  if (Array.isArray(spec)) ({ tree, columns } = treeFromRows(spec, opts.path, columns, opts.sep, opts.size));
  else if (isObject(spec)) {
    tree = spec;
    if (!columns.length) columns = [...treeColumns(spec)];
  } else throw new Error("the expression should give a tree { name, children } or an array of rows");
  if (opts.size && !columns.includes(opts.size)) {
    columns = [...columns, opts.size];
  }
  const root = treeNode(tree, [], columns, opts.size || columns[0], undefined);
  root.columns = columns;
  return root;
}

/** The node at `path`, or null. */
export function nodeAt(root, path) {
  let node = root;
  for (const name of Array.isArray(path) ? path : []) {
    node = node?.children?.find((k) => k.name === String(name));
    if (!node) return null;
  }
  return node;
}

/** The deepest parent along `path`: the node itself if it has children, else the one above it. */
export function deepestParent(root, path) {
  let node = root;
  for (const name of Array.isArray(path) ? path : []) {
    const next = node.children?.find((k) => k.name === String(name));
    if (!next?.children) break;
    node = next;
  }
  return node;
}

/** An element with a class and, optionally, text. */
export const treeEl = (tag, className, text) => Object.assign(document.createElement(tag), { className, ...(text != null && { textContent: text }) });

const treePathOf = (value) => (Array.isArray(value) ? value.map(String) : Array.isArray(value?.path) ? value.path.map(String) : null);

/**
 * The base of <t-treemap> and <t-nested-table>. It evaluates the expression (in a
 * <script type="text/plain"> or at `src`), builds the tree, and keeps two variables:
 * `name`, the focused path (an array of names, [] for the root), and `hover`, the node
 * under the pointer. Subclasses implement build() and draw(), and call focus() and hoverOn().
 */
export class TreeElement extends TangleElement {
  static observedAttributes = ["path", "value", "columns", "sep", "format", "height", "depth", "expand", "percent"];

  connectedCallback() {
    this._source ??= this.hasAttribute("src")
      ? fetch(this.getAttribute("src")).then((r) => {
          if (!r.ok) throw new Error(`${this.getAttribute("src")}: ${r.status}`);
          return r.text();
        })
      : Promise.resolve(this.querySelector("script")?.textContent ?? this.textContent);
    // The path starts at the top, so expressions can read it before the tree has loaded.
    const name = this.getAttribute("name");
    if (name) declareMeta(this.scope, name, {}, []);
    if (!this._box) {
      for (const child of [...this.childNodes]) if (child.nodeType === 3) child.remove(); // a bare expression's text
      this.build();
      this.append(this._box);
    }
    const token = (this._token = {});
    this._source.then(
      (expr) => {
        if (this._token === token && this.isConnected) this.start(expr);
      },
      (error) => {
        if (this._token === token) this.showError(error);
      },
    );
  }

  disconnectedCallback() {
    this._token = null;
    super.disconnectedCallback();
  }

  attributeChangedCallback() {
    if (this._raw !== undefined) this.refresh();
  }

  start(expr) {
    const scope = this.scope;
    this.watch(() => {
      let raw;
      try {
        // Inside the effect, so every variable the expression reads is tracked.
        raw = evalWith(scope, expr, {});
      } catch (error) {
        this.showError(error);
        return;
      }
      untracked(() => {
        this._raw = raw;
        this.refresh();
      });
    });
    const name = this.getAttribute("name");
    if (name) {
      this.watch(() => {
        const path = treePathOf(scope.get(name)) ?? [];
        untracked(() => {
          this._focus = path;
          if (this._root) this.draw();
        });
      });
    }
    const hover = this.getAttribute("hover");
    if (hover) {
      this.watch(() => {
        const path = treePathOf(scope.get(hover));
        untracked(() => this.paintHover(path ? path.join("\u001f") : null));
      });
    }
  }

  /** The tree again, from the expression's last value and the attributes. */
  refresh() {
    try {
      this._root = hierarchy(this._raw, {
        path: this.getAttribute("path"),
        columns: this.getAttribute("columns"),
        size: this.getAttribute("value"),
        sep: this.getAttribute("sep"),
      });
    } catch (error) {
      this.showError(error);
      return;
    }
    this._error?.remove();
    if (!this._box.isConnected) this.append(this._box);
    this._focus ??= [];
    this.draw();
    // The hovered node's object follows the new tree.
    const hover = this.getAttribute("hover");
    const was = hover ? treePathOf(this.scope.peek(hover)) : null;
    if (was) {
      const node = nodeAt(this._root, was);
      this.scope.set(hover, node ? node.spec : null);
    }
  }

  /** Focuses a path: through the name variable, so other elements on it follow. */
  focus(path) {
    const name = this.getAttribute("name");
    if (name) this.scope.set(name, path);
    else {
      this._focus = path;
      this.draw();
    }
  }

  hoverOn(node) {
    const key = node ? node.key : null;
    if (key === this._hoverKey) return;
    const hover = this.getAttribute("hover");
    if (hover) this.scope.set(hover, node ? node.spec : null);
    else this.paintHover(key);
  }

  /** Marks the hovered node; subclasses highlight it. */
  paintHover(key) {
    this._hoverKey = key;
  }

  /** The column that sizes things: the value attribute if it's a column, else the first. */
  sizeColumn() {
    const want = this.getAttribute("value");
    return this._root.columns.includes(want) ? want : this._root.columns[0];
  }

  /** A column's value as text, by the format-<column> attribute, else format. */
  formatColumn(col, value) {
    return formatValue(value, this.getAttribute(`format-${col}`) || this.getAttribute("format") || undefined);
  }

  showError(error) {
    this._box?.remove();
    this._error ??= Object.assign(document.createElement("div"), { className: "tangle-tree-error" });
    this._error.textContent = `${this.localName}: ${error.message}`;
    this.append(this._error);
  }
}
