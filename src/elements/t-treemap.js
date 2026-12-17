import { isObject, graphColor } from "./t-graph.js";
import { TreeElement, nodeAt, deepestParent, treeEl } from "../core/tree.js";

// ---------------------------------------------------------------------------
// <t-treemap>: a hierarchy as nested rectangles, each as big as its value. The
// tree, or rows grouped by the `path` columns, comes from an expression that reruns
// when a variable it read changes (see core/tree.js). Clicking a parent zooms into
// it and clicking a leaf picks it: either way, its path is the name variable.
// ---------------------------------------------------------------------------

const TREEMAP_HEADER = 18; // the strip with an open parent's name
const TREEMAP_PAD = 2; // between an open parent's edge and its children
const TREEMAP_MIN_OPEN_W = 40; // a parent smaller than this is drawn closed
const TREEMAP_MIN_OPEN_H = TREEMAP_HEADER + 14;
const TREEMAP_RATIO = (1 + Math.sqrt(5)) / 2; // the aspect ratio squarify aims for
// Motion: a zoom moves every cell across the map, so it gets time for the eye to follow
// which rectangle went where. New numbers only nudge the cells, so they glide briefly, and
// redraws that come in quick succession (a drag, a resize) don't glide at all, or the
// cells would trail behind the pointer.
const TREEMAP_ZOOM = { ms: 500, ease: "cubic-bezier(0.4, 0, 0.2, 1)" };
const TREEMAP_MOVE = { ms: 250, ease: "cubic-bezier(0.215, 0.61, 0.355, 1)" };
const TREEMAP_BURST_MS = 200; // redraws closer together than this don't glide
const TREEMAP_SEP = "\u001f"; // between the names in a node's key

/** Maps a rectangle [x0, y0, x1, y1] from the box `from` to the box `to`, keeping its place inside. */
function carry([x0, y0, x1, y1], from, to) {
  const sx = (to[2] - to[0]) / (from[2] - from[0] || 1);
  const sy = (to[3] - to[1]) / (from[3] - from[1] || 1);
  return [to[0] + (x0 - from[0]) * sx, to[1] + (y0 - from[1]) * sy, to[0] + (x1 - from[0]) * sx, to[1] + (y1 - from[1]) * sy];
}

const placeCell = (div, [x0, y0, x1, y1]) =>
  Object.assign(div.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });

/**
 * Squarified rectangles for `values` (largest first) in the box x0, y0, x1, y1, as
 * [x0, y0, x1, y1] in the same order. After Bruls, Huizing and van Wijk, as d3 does it.
 */
export function squarify(values, x0, y0, x1, y1) {
  const out = [];
  let total = values.reduce((a, b) => a + b, 0);
  let i0 = 0;
  const n = values.length;
  while (i0 < n) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    let i1 = i0;
    let sum = values[i1++];
    let min = sum;
    let max = sum;
    const alpha = Math.max(dy / dx, dx / dy) / (total * TREEMAP_RATIO);
    let beta = sum * sum * alpha;
    let best = Math.max(max / beta, beta / min);
    for (; i1 < n; i1++) {
      const v = values[i1];
      const s = sum + v;
      const lo = Math.min(min, v);
      const hi = Math.max(max, v);
      beta = s * s * alpha;
      const ratio = Math.max(hi / beta, beta / lo);
      if (ratio > best) break;
      [sum, min, max, best] = [s, lo, hi, ratio];
    }
    if (dx < dy) {
      // A row across the top.
      const y = total ? y0 + (dy * sum) / total : y1;
      let x = x0;
      for (let i = i0; i < i1; i++) {
        const nx = i === i1 - 1 ? x1 : x + (sum ? (dx * values[i]) / sum : 0);
        out.push([x, y0, nx, y]);
        x = nx;
      }
      y0 = y;
    } else {
      // A column down the left.
      const x = total ? x0 + (dx * sum) / total : x1;
      let y = y0;
      for (let i = i0; i < i1; i++) {
        const ny = i === i1 - 1 ? y1 : y + (sum ? (dy * values[i]) / sum : 0);
        out.push([x0, y, x, ny]);
        y = ny;
      }
      x0 = x;
    }
    total -= sum;
    i0 = i1;
  }
  return out;
}

/**
 * The rectangles to draw for `view` in a width × height box, `depth` levels down. Each cell is
 * { node, x0, y0, x1, y1, level, open }: an open cell is a parent drawn with a header strip
 * and its children inside, a closed one is filled.
 */
export function treemapLayout(view, width, height, depth = 2) {
  const cells = [];
  const shown = (node) => node.children?.filter((k) => k.value > 0) ?? [];
  const place = (node, x0, y0, x1, y1, level) => {
    if (x1 - x0 < 1 || y1 - y0 < 1) return;
    const kids = shown(node);
    if (level > 0) {
      const open = kids.length > 0 && level < depth && x1 - x0 >= TREEMAP_MIN_OPEN_W && y1 - y0 >= TREEMAP_MIN_OPEN_H;
      cells.push({ node, x0, y0, x1, y1, level, open });
      if (!open) return;
      x0 += TREEMAP_PAD;
      x1 -= TREEMAP_PAD;
      y0 += TREEMAP_HEADER;
      y1 -= TREEMAP_PAD;
    } else if (!kids.length) {
      if (node.value > 0) cells.push({ node, x0, y0, x1, y1, level: 1, open: false });
      return;
    }
    kids.sort((a, b) => b.value - a.value);
    const rects = squarify(kids.map((k) => k.value), x0, y0, x1, y1);
    kids.forEach((k, i) => place(k, ...rects[i], level + 1));
  };
  place(view, 0, 0, width, height, 0);
  return cells;
}

// <t-treemap name="focus" hover="h"><script type="text/plain">{ name, children }</script></t-treemap>
// or rows: <t-treemap path="team project" value="hours"><script type="text/plain">rows</script>.
export class TTreemap extends TreeElement {
  build() {
    this._box = treeEl("div", "tangle-treemap");
    this._crumbs = treeEl("nav", "tangle-treemap-crumbs");
    this._crumbs.setAttribute("aria-label", "Zoom");
    this._plot = treeEl("div", "tangle-treemap-plot");
    this._plot.setAttribute("role", "group");
    this._plot.setAttribute("aria-label", this.getAttribute("label") ?? "Treemap");
    this._tip = treeEl("div", "tangle-treemap-tooltip");
    this._tip.hidden = true;
    this._box.append(this._crumbs, this._plot, this._tip);
    this._cells = new Map(); // node key -> div, so a cell that stays moves instead of being redrawn

    const cellOf = (event) => this._cells.get(event.target.closest?.(".tangle-treemap-cell")?.dataset.key);
    this._plot.addEventListener("click", (event) => {
      const cell = cellOf(event);
      if (cell) this.choose(cell.__node);
    });
    this._box.addEventListener("keydown", (event) => {
      const cell = cellOf(event);
      if (cell && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        this.choose(cell.__node);
      } else if (event.key === "Escape" && this._focus?.length) {
        event.preventDefault();
        this.focus(this._focus.slice(0, -1));
      }
    });
    this._plot.addEventListener("pointermove", (event) => {
      this._pointerIn = true;
      const cell = cellOf(event);
      this.hoverOn(cell ? cell.__node : null);
      if (cell) this.moveTip(event);
    });
    // Only this treemap's own pointer or focus shows its tooltip, not a hover from another element.
    this._plot.addEventListener("pointerleave", () => {
      this._pointerIn = false;
      this.hoverOn(null);
    });
    this._plot.addEventListener("focusin", (event) => {
      const cell = cellOf(event);
      this._pointerIn = Boolean(cell);
      if (cell) this.hoverOn(cell.__node);
    });
    this._plot.addEventListener("focusout", () => {
      this._pointerIn = false;
      this.hoverOn(null);
    });
    new ResizeObserver(() => {
      if (this._root && this._plot.clientWidth !== this._width) this.draw();
    }).observe(this._plot);
  }

  /** A parent zooms in. A leaf is picked, and the view goes to its parent; picking it again lets go. */
  choose(node) {
    const picked = this._focus.length === node.path.length && node.path.every((n, i) => n === this._focus[i]);
    this.focus(picked && !node.children ? node.path.slice(0, -1) : node.path);
  }

  draw() {
    const root = this._root;
    const view = (this._view = deepestParent(root, this._focus));
    const picked = nodeAt(root, this._focus);
    const pickedKey = picked && picked !== view ? picked.key : null;
    const width = this._plot.clientWidth || 640;
    const height = Number(this.getAttribute("height")) || 400;
    this._plot.style.height = `${height}px`;
    this.drawCrumbs(view, pickedKey ? picked : null);
    const depth = Math.max(1, Number(this.getAttribute("depth")) || 2);
    const size = this.sizeColumn();
    const cells = treemapLayout(view, width, height, depth);

    // Where every cell was and goes, with the view as the whole map, for the motion.
    const was = { view: this._viewKey, rects: this._rects ?? new Map(), box: [0, 0, this._width, this._height] };
    const now = { view: view.key, rects: new Map(cells.map((c) => [c.node.key, [c.x0, c.y0, c.x1, c.y1]])), box: [0, 0, width, height] };
    const motion = this.motion(was.view, view.key);
    [this._viewKey, this._rects, this._width, this._height] = [view.key, now.rects, width, height];
    this._plot.style.setProperty("--tangle-treemap-ms", `${motion?.ms ?? 0}ms`);
    this._plot.style.setProperty("--tangle-treemap-ease", motion?.ease ?? "linear");
    const rectIn = (side, key) => (key === side.view ? side.box : side.rects.get(key));
    // A cell that comes or goes moves with the nearest node above it that's drawn both before
    // and after, so it grows out of that node or shrinks into it. Failing that, with the view
    // that's drawn on both sides: a zoom in pushes the rest off the edges, a zoom out pulls it in.
    const anchor = (key) => {
      const parts = key.split(TREEMAP_SEP);
      for (let i = parts.length - 1; i >= 0; i--) {
        const k = parts.slice(0, i).join(TREEMAP_SEP);
        if (rectIn(was, k) && rectIn(now, k)) return [rectIn(was, k), rectIn(now, k)];
      }
      if (rectIn(now, was.view)) return [was.box, rectIn(now, was.view)];
      if (rectIn(was, view.key)) return [rectIn(was, view.key), now.box];
      return null;
    };

    const keep = new Set();
    const entering = [];
    for (const cell of cells) {
      const { node } = cell;
      keep.add(node.key);
      let div = this._cells.get(node.key);
      if (!div) {
        div = treeEl("div", "tangle-treemap-cell");
        div.dataset.key = node.key;
        div.append(treeEl("span", "tangle-treemap-name"), treeEl("span", "tangle-treemap-value"));
        this._cells.set(node.key, div);
        if (motion) {
          const pair = anchor(node.key);
          div.style.transition = "none";
          if (pair) placeCell(div, carry(rectIn(now, node.key), pair[1], pair[0]));
          else {
            placeCell(div, rectIn(now, node.key));
            div.style.opacity = 0;
          }
          entering.push(div);
        }
      }
      div.__node = node;
      div.__rect = rectIn(now, node.key);
      const w = cell.x1 - cell.x0;
      const h = cell.y1 - cell.y0;
      div.style.zIndex = cell.level;
      div.style.setProperty("--cell", graphColor(node.color, null));
      div.classList.toggle("is-open", cell.open);
      div.classList.toggle("is-tiny", w < 28 || h < 15);
      div.classList.toggle("is-short", h < 32);
      div.classList.toggle("is-picked", node.key === pickedKey);
      div.tabIndex = 0;
      div.setAttribute("role", "button");
      div.setAttribute("aria-label", `${node.name}: ${this.formatColumn(size, node.value)}${node.children ? ", zoom in" : ""}`);
      div.firstChild.textContent = node.name;
      div.lastChild.textContent = this.formatColumn(size, node.value);
      if (!div.isConnected) this._plot.append(div);
      if (!entering.includes(div)) placeCell(div, div.__rect);
    }
    // The new cells start where they come from, then glide to their places.
    if (entering.length) {
      void this._plot.offsetWidth;
      for (const div of entering) {
        div.style.transition = "";
        div.style.opacity = "";
        placeCell(div, div.__rect);
      }
    }
    for (const [key, div] of this._cells) {
      if (keep.has(key)) continue;
      this._cells.delete(key);
      if (!motion) {
        div.remove();
        continue;
      }
      // A cell that goes shrinks into its node, or slides off the edge, and fades. It stacks
      // by its depth below the new view, so files shrinking into their folder stay on top of it.
      const pair = anchor(key);
      div.style.zIndex = Math.max(0, div.__node.path.length - view.path.length);
      div.classList.add("is-leaving");
      div.removeAttribute("tabindex");
      if (pair) placeCell(div, carry(was.rects.get(key), pair[0], pair[1]));
      div.style.opacity = 0;
      setTimeout(() => div.remove(), motion.ms);
    }
    if (this._hoverKey && !keep.has(this._hoverKey)) this._tip.hidden = true;
  }

  /**
   * How the cells move to a new drawing: a zoom when the view changed, a short glide when the
   * numbers did, and nothing for the first drawing, for redraws in quick succession, or with
   * reduced motion.
   */
  motion(wasView, view) {
    const time = performance.now();
    const burst = time - (this._drawnAt ?? -Infinity) < TREEMAP_BURST_MS;
    this._drawnAt = time;
    if (wasView === undefined || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return null;
    if (wasView !== view) return TREEMAP_ZOOM;
    return burst ? null : TREEMAP_MOVE;
  }

  /** The bar above: each step down to the view, as a button back to it, then a picked leaf. */
  drawCrumbs(view, picked) {
    const nodes = [this._root];
    for (const name of view.path) nodes.push(nodes.at(-1).children.find((k) => k.name === name));
    const size = this.sizeColumn();
    const parts = [];
    nodes.forEach((node, i) => {
      if (i) parts.push(treeEl("span", "tangle-treemap-sep", "›"));
      if (node === view) {
        const here = treeEl("span", "tangle-treemap-crumb", node.name || "All");
        here.setAttribute("aria-current", "location");
        parts.push(here);
      } else {
        const button = treeEl("button", "tangle-treemap-crumb", node.name || "All");
        button.type = "button";
        button.addEventListener("click", () => this.focus(node.path));
        parts.push(button);
      }
    });
    if (picked) parts.push(treeEl("span", "tangle-treemap-sep", "›"), treeEl("span", "tangle-treemap-crumb is-picked", picked.name));
    parts.push(treeEl("span", "tangle-treemap-total", this.formatColumn(size, (picked ?? view).value)));
    this._crumbs.replaceChildren(...parts);
  }

  paintHover(key) {
    super.paintHover(key);
    // A node too deep to be drawn here, say hovered in a table, lights up the cell it's in.
    const parts = key == null ? [] : key.split("\u001f");
    let shown = null;
    for (let i = parts.length; i > 0 && !shown; i--) if (this._cells.has(parts.slice(0, i).join("\u001f"))) shown = parts.slice(0, i).join("\u001f");
    for (const [k, div] of this._cells) div.classList.toggle("is-hovered", k === shown);
    const node = key == null ? null : this._cells.get(key)?.__node;
    if (node && this._pointerIn) this.showTip(node);
    else this._tip.hidden = true;
  }

  /** A tooltip with the node's path, its columns, its share of the view, and its data. */
  showTip(node) {
    const view = this._view;
    const size = this.sizeColumn();
    const share = view.value ? (100 * node.value) / view.value : 0;
    const rows = [treeEl("strong", "", node.path.slice(view.path.length).join(" / ") || node.name)];
    rows.push(treeEl("div", "", `${this.formatColumn(size, node.value)} · ${share < 1 ? share.toFixed(1) : Math.round(share)}% of ${view.name || "All"}`));
    const extra = { ...Object.fromEntries(Object.entries(node.values).filter(([c]) => c !== size).map(([c, v]) => [c, this.formatColumn(c, v)])) };
    if (isObject(node.spec.data)) Object.assign(extra, node.spec.data);
    for (const [key, value] of Object.entries(extra)) {
      const row = treeEl("div", "");
      row.append(treeEl("span", "key", `${key} `), typeof value === "object" ? JSON.stringify(value) : String(value));
      rows.push(row);
    }
    this._tip.replaceChildren(...rows);
    this._tip.hidden = false;
  }

  moveTip(event) {
    const box = this._box.getBoundingClientRect();
    const tip = this._tip;
    let x = event.clientX - box.left + 12;
    if (x + tip.offsetWidth > box.width) x = Math.max(0, event.clientX - box.left - tip.offsetWidth - 12);
    tip.style.left = `${x}px`;
    tip.style.top = `${event.clientY - box.top + 12}px`;
  }
}
