import { graphColor } from "./t-graph.js";
import { TreeElement, nodeAt, treeEl } from "../core/tree.js";

// ---------------------------------------------------------------------------
// <t-nested-table>: a hierarchy as a table whose rows open and close, with a
// column per value and its share of the total. It reads the same trees and rows
// as <t-treemap> (core/tree.js), and the same two variables: clicking a name puts
// its path in the name variable, and opens the rows down to the path that's there.
// ---------------------------------------------------------------------------

// <t-nested-table name="focus" hover="h" path="team project"><script type="text/plain">rows</script></t-nested-table>
export class TNestedTable extends TreeElement {
  build() {
    this._box = treeEl("div", "tangle-nested-table");
    this._table = treeEl("table", "");
    this._table.setAttribute("aria-label", this.getAttribute("label") ?? "Table");
    this._head = treeEl("thead", "");
    this._body = treeEl("tbody", "");
    this._table.append(this._head, this._body);
    this._box.append(this._table);
    this._open = null; // keys of the open rows, made on the first draw

    const rowOf = (event) => event.target.closest?.("tr")?.__node;
    this._body.addEventListener("click", (event) => {
      const node = rowOf(event);
      if (!node) return;
      if (event.target.closest(".tangle-nested-table-toggle")) this.toggle(node);
      else if (event.target.closest(".tangle-nested-table-name")) this.choose(node);
    });
    this._body.addEventListener("keydown", (event) => {
      const node = rowOf(event);
      if (!node?.children) return;
      const open = this._open.has(node.key);
      if ((event.key === "ArrowRight" && !open) || (event.key === "ArrowLeft" && open)) {
        event.preventDefault();
        this.toggle(node);
      }
    });
    this._body.addEventListener("pointerover", (event) => {
      const node = rowOf(event);
      if (node) this.hoverOn(node);
    });
    this._body.addEventListener("pointerleave", () => this.hoverOn(null));
    this._body.addEventListener("focusin", (event) => {
      const node = rowOf(event);
      if (node) this.hoverOn(node);
    });
    this._body.addEventListener("focusout", () => this.hoverOn(null));
  }

  /** Picks a row, and picking it again goes back to its parent. */
  choose(node) {
    const picked = this._focus.length === node.path.length && node.path.every((n, i) => n === this._focus[i]);
    this.focus(picked ? node.path.slice(0, -1) : node.path);
  }

  toggle(node) {
    if (this._open.has(node.key)) this._open.delete(node.key);
    else this._open.add(node.key);
    this.draw();
  }

  /** The columns that get a share: all of them, those the percent attribute names, or none. */
  percentColumns(columns) {
    const attr = this.getAttribute("percent");
    if (attr == null || attr.trim() === "") return columns;
    if (attr.trim() === "none") return [];
    const want = attr.split(/[\s,]+/).filter(Boolean);
    const unknown = want.filter((c) => !columns.includes(c));
    if (unknown.length) throw new Error(`percent names ${unknown.join(", ")}, which isn't a column (the columns are ${columns.join(", ")})`);
    return want;
  }

  draw() {
    const root = this._root;
    const columns = root.columns;
    let percent;
    try {
      percent = this.percentColumns(columns);
    } catch (error) {
      this.showError(error);
      return;
    }
    if (!this._open) {
      // The rows above the expand depth start open.
      const depth = Math.max(0, Number(this.getAttribute("expand") ?? 1));
      this._open = new Set();
      const walk = (node) => {
        if (node.path.length >= depth || !node.children) return;
        this._open.add(node.key);
        node.children.forEach(walk);
      };
      walk(root);
    }
    // The focused path shows: the rows down to it are open, and so is it, if it has rows.
    const focused = nodeAt(root, this._focus);
    if (focused && this._focus.join("\u001f") !== this._shown) {
      this._shown = this._focus.join("\u001f");
      for (let i = 0; i <= focused.path.length; i++) this._open.add(focused.path.slice(0, i).join("\u001f"));
      if (!focused.children) this._open.delete(focused.key);
    }

    const head = treeEl("tr", "");
    head.append(treeEl("th", "tangle-nested-table-name-head", ""));
    for (const c of columns) {
      head.append(treeEl("th", "", c));
      if (percent.includes(c)) head.append(treeEl("th", "tangle-nested-table-share", "%"));
    }
    this._head.replaceChildren(head);

    const refocus = this._body.contains(document.activeElement) ? document.activeElement.closest("tr")?.__node?.key : null;
    const pickedKey = focused && focused !== root ? focused.key : null;
    const rows = [];
    const add = (node) => {
      const tr = treeEl("tr", "");
      tr.__node = node;
      tr.classList.toggle("is-picked", node.key === pickedKey);
      tr.classList.toggle("is-hovered", node.key === this._hoverKey);
      tr.classList.toggle("is-root", node === root);
      const open = this._open.has(node.key);
      const name = treeEl("td", "tangle-nested-table-label");
      name.style.setProperty("--level", node.path.length);
      if (node.children) {
        const toggle = treeEl("button", "tangle-nested-table-toggle", open ? "▾" : "▸");
        toggle.type = "button";
        toggle.tabIndex = -1; // the name takes the focus; arrow keys open and close
        toggle.setAttribute("aria-label", `${open ? "Close" : "Open"} ${node.name || "All"}`);
        name.append(toggle);
      } else name.append(treeEl("span", "tangle-nested-table-toggle", ""));
      if (node.color != null) {
        const swatch = treeEl("span", "tangle-nested-table-swatch");
        swatch.style.setProperty("--cell", graphColor(node.color, null));
        name.append(swatch);
      }
      const button = treeEl("button", "tangle-nested-table-name", node.name || "All");
      button.type = "button";
      button.setAttribute("aria-pressed", String(node.key === pickedKey));
      if (node.children) button.setAttribute("aria-expanded", String(open));
      name.append(button);
      tr.append(name);
      for (const c of columns) {
        tr.append(treeEl("td", "tangle-nested-table-number", this.formatColumn(c, node.values[c])));
        if (percent.includes(c)) {
          const share = root.values[c] ? node.values[c] / root.values[c] : 0;
          const td = treeEl("td", "tangle-nested-table-share", `${(100 * share).toFixed(share < 0.1 ? 1 : 0)}%`);
          td.style.setProperty("--share", `${Math.max(0, Math.min(1, share)) * 100}%`);
          tr.append(td);
        }
      }
      rows.push(tr);
      if (open) node.children?.forEach(add);
    };
    add(root);
    this._body.replaceChildren(...rows);
    if (refocus != null) rows.find((tr) => tr.__node.key === refocus)?.querySelector(".tangle-nested-table-name")?.focus();
  }

  paintHover(key) {
    super.paintHover(key);
    for (const tr of this._body.children) tr.classList.toggle("is-hovered", tr.__node?.key === key);
  }
}
