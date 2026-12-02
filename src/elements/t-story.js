import { untracked } from "../core/signals.js";
import { TangleElement, Base, declareMeta } from "../core/element.js";
import { NAME_RE } from "../core/scope.js";

// How long the is-stepping classes stay on after a step changes, for animations.
const STORY_STEPPING = 1000;
const STORY_STEPPING_CLASSES = ["is-stepping", "is-stepping-forward", "is-stepping-back"];

/** A step number from an attribute: 1-based, kept within 1…count. */
export function clampStep(value, count) {
  const n = Math.round(Number(value));
  if (!count) return 0;
  return Number.isFinite(n) ? Math.min(Math.max(n, 1), count) : 1;
}

// <t-story name="step" layout="side">
//   <t-step>
//     <header><strong>Your HTML</strong></header>
//     <p>The story of this step, as long as it needs to be.</p>
//   </t-step>
//   <t-step arrow="tangle.js upgrades them">…</t-step>
// </t-story>
//
// A story told in steps. Each step's <header> becomes a box in a chain of boxes, and
// the rest of the step is its story, shown in one panel for the step that's active.
// The reader moves with the boxes or with the buttons on the panel's bar; the page
// never scrolls by itself. All the stories sit in the same grid cell, so the panel is
// as tall as the longest one and the buttons never move. The steps stay in the light
// DOM, laid out even while hidden, so the live elements in them keep their scope and
// keep working. With name, the active step is a variable, both ways.
export class TStory extends TangleElement {
  static observedAttributes = ["layout"];

  connectedCallback() {
    // The steps have to be there: wait for them if the page is still loading.
    if (document.readyState === "loading" && !this._built) {
      document.addEventListener("DOMContentLoaded", () => this.isConnected && this.connectedCallback(), { once: true });
      return;
    }
    if (!this._built) this.build();
    if (!this._steps.length) return;
    this.bind();
    // The story panel never shrinks back, so a live number in the longest story that
    // wraps onto another line can push the page down once, but can't make it jitter.
    // Only a new width, which reflows everything anyway, starts over.
    this._resize = new ResizeObserver(() => {
      const pages = this._pages;
      if (pages.clientWidth !== this._width) {
        this._width = pages.clientWidth;
        pages.style.minHeight = "";
      }
      pages.style.minHeight = `${pages.offsetHeight}px`;
    });
    this._resize.observe(this._pages);
  }

  disconnectedCallback() {
    this._resize?.disconnect();
    clearTimeout(this._stepping);
    super.disconnectedCallback();
  }

  attributeChangedCallback() {
    if (this._root) this._root.dataset.layout = this.layout;
  }

  get layout() {
    return this.getAttribute("layout") === "top" ? "top" : "side";
  }

  /** The active step, counting from 1. */
  get step() {
    return this._step ?? 0;
  }
  set step(value) {
    if (this._steps?.length) this.show(value);
  }

  build() {
    this._built = true;
    this._steps = [...this.children].filter((el) => el.localName === "t-step");
    if (!this._steps.length) {
      console.error("tangle: <t-story> needs <t-step> children", this);
      return;
    }
    const div = (cls, text) => Object.assign(document.createElement("div"), { className: cls, textContent: text ?? "" });
    const root = div("tangle-story");
    root.dataset.layout = this.layout;
    const chain = div("tangle-story-chain");
    const panel = div("tangle-story-panel");
    const pages = div("tangle-story-pages");
    pages.setAttribute("aria-live", "polite");

    this._titles = [];
    this._boxes = this._steps.map((step, i) => {
      if (i > 0) {
        const arrow = div("tangle-story-arrow");
        arrow.setAttribute("aria-hidden", "true");
        const label = step.getAttribute("arrow");
        if (label) arrow.append(div("tangle-story-arrow-label", label));
        chain.append(arrow);
      }
      const box = div("tangle-story-box");
      const header = [...step.children].find((el) => el.localName === "header");
      if (header) box.append(header);
      else box.append(step.getAttribute("label") ?? `${i + 1}`);
      this._titles.push(step.getAttribute("label") ?? (header?.querySelector("strong") ?? header)?.textContent.trim() ?? "");
      box.setAttribute("role", "button");
      box.tabIndex = 0;
      // A live element in a box, like a <t-num> to drag, works without picking the step.
      box.addEventListener("click", (event) => {
        for (let el = event.target; el && el !== box; el = el.parentElement) if (el.localName.startsWith("t-")) return;
        this.show(i + 1);
      });
      chain.append(box);
      pages.append(step);
      return box;
    });

    // The bar on top of the panel: where we are, the step's title, and the way on.
    const bar = div("tangle-story-bar");
    const button = (cls, text, label) => {
      const b = Object.assign(document.createElement("button"), { type: "button", className: cls, textContent: text });
      b.setAttribute("aria-label", label);
      return b;
    };
    this._count = div("tangle-story-count");
    this._title = div("tangle-story-title");
    this._prev = button("tangle-story-prev", "‹", "Previous step");
    this._next = button("tangle-story-next", "›", "Next step");
    this._prev.addEventListener("click", () => this.show(this.step - 1));
    this._next.addEventListener("click", () => this.show(this.step + 1));
    bar.append(this._count, this._title, this._prev, this._next);

    panel.append(bar, pages);
    root.append(chain, panel);
    this.append(root);

    // Arrow keys move through the steps, but only from the story's own controls, so a
    // <t-num> inside a step still steps its number.
    root.addEventListener("keydown", (event) => {
      const own = event.target === this._prev || event.target === this._next || this._boxes.includes(event.target);
      if (!own || event.altKey || event.metaKey || event.ctrlKey) return;
      const moves = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
      if (event.key in moves) {
        this.show(this.step + moves[event.key]);
        if (this._boxes.includes(event.target)) this._boxes[this.step - 1].focus();
      } else if (this._boxes.includes(event.target) && (event.key === "Enter" || event.key === " ")) {
        this.show(this._boxes.indexOf(event.target) + 1);
      } else return;
      event.preventDefault();
    });

    this._root = root;
    this._pages = pages;
    this.show(this.getAttribute("start") ?? 1);
  }

  /** With name="x", follow the variable x, which starts at the step shown. */
  bind() {
    const name = this.getAttribute("name");
    if (name === null) return;
    if (!NAME_RE.test(name)) return console.error('tangle: <t-story> needs a valid name="…"', this);
    declareMeta(this.scope, name, {}, this.step);
    this._name = name;
    this.watch((scope) => {
      const value = scope.get(name);
      untracked(() => this.show(value));
    });
  }

  show(value) {
    const count = this._steps.length;
    const n = clampStep(value, count);
    // After a change, the story's scope (or the page) has the class is-stepping for a
    // moment, so CSS can animate what the new step draws, and not every redraw. A move
    // of one step also adds is-stepping-forward or is-stepping-back, so the line that
    // was this step's can turn into the one that's now the step before, or back. The
    // classes go on before the variable changes, so they're there when charts redraw.
    if (this._step && n !== this._step) {
      const host = this.closest("t-scope") ?? document.documentElement;
      const delta = n - this._step;
      host.classList.remove(...STORY_STEPPING_CLASSES);
      host.classList.add("is-stepping");
      if (delta === 1) host.classList.add("is-stepping-forward");
      if (delta === -1) host.classList.add("is-stepping-back");
      clearTimeout(this._stepping);
      this._stepping = setTimeout(() => host.classList.remove(...STORY_STEPPING_CLASSES), STORY_STEPPING);
    }
    // Setting the variable to 9 in a story of 4 shows step 4, and puts 4 back.
    if (this._name && this.isConnected && this.scope.peek(this._name) !== n) this.scope.set(this._name, n);
    if (n === this._step) return;
    this._step = n;
    this._steps.forEach((step, i) => {
      const active = i + 1 === n;
      step.classList.toggle("is-active", active);
      step.inert = !active;
      const box = this._boxes[i];
      box.classList.toggle("is-active", active);
      box.classList.toggle("is-after", i + 1 > n);
      if (active) box.setAttribute("aria-current", "step");
      else box.removeAttribute("aria-current");
      box.previousElementSibling?.classList.toggle("is-active", active);
    });
    this._count.textContent = `${n} / ${count}`;
    this._title.textContent = this._titles[n - 1];
    this._prev.setAttribute("aria-disabled", String(n === 1));
    this._next.setAttribute("aria-disabled", String(n === count));
    this.dispatchEvent(new CustomEvent("step", { detail: { step: n } }));
  }
}

// A step of a <t-story>. It has no behavior of its own.
export class TStep extends Base {}
