import { Base } from "../core/element.js";
import { attachPopover } from "../core/popover.js";

const POPOVER_CSS = `
  :host { display: inline; }
  :host([for]) { display: contents; }
  .label {
    text-decoration: underline dotted color-mix(in srgb, currentColor 55%, transparent);
    text-decoration-thickness: 1.5px;
    text-underline-offset: 0.2em;
    cursor: pointer;
    border-radius: 3px;
    outline: none;
  }
  .label:hover, .label[aria-expanded="true"] { text-decoration-color: var(--tangle-accent); }
  .label:focus-visible { outline: 2px solid var(--tangle-accent); outline-offset: 1px; }
  /* In a corner of its box, the trigger is an icon: not underlined, faint, and in
     the accent color when it's live. */
  :host([corner]) { position: absolute; line-height: 1; }
  :host([corner="top-right"]) { top: 8px; right: 10px; }
  :host([corner="top-left"]) { top: 8px; left: 10px; }
  :host([corner="bottom-right"]) { bottom: 8px; right: 10px; }
  :host([corner="bottom-left"]) { bottom: 8px; left: 10px; }
  :host([corner]) .label { text-decoration: none; opacity: 0.6; }
  :host([corner]) .label:hover, :host([corner]) .label[aria-expanded="true"], :host([corner]) .label:focus-visible {
    opacity: 1;
    color: var(--tangle-accent);
  }
  /* A custom icon: <svg slot="label">. Without its own size, it's as big as the text. */
  ::slotted(svg) { vertical-align: -0.125em; }
  ::slotted(svg:not([width])) { width: 1em; height: 1em; }
  [part="panel"] {
    position: fixed;
    inset: auto;
    margin: 0;
    box-sizing: border-box;
    width: max-content;
    max-width: min(26rem, calc(100vw - 16px));
    max-height: calc(100vh - 16px);
    overflow: auto;
    padding: 10px 30px 10px 14px;
    border: 1px solid color-mix(in srgb, currentColor 15%, transparent);
    border-radius: 8px;
    background: var(--tangle-surface);
    color: inherit;
    box-shadow: 0 6px 22px rgb(0 0 0 / 0.14);
    font-size: 0.92em;
    font-weight: normal;
    font-style: normal;
    line-height: 1.45;
    text-align: start;
    text-indent: 0;
    white-space: normal;
    letter-spacing: normal;
  }
  [part="panel"].is-pinned {
    border-color: color-mix(in srgb, var(--tangle-accent) 55%, transparent);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--tangle-accent) 14%, transparent), 0 6px 22px rgb(0 0 0 / 0.14);
  }
  [part="panel"]:not([popover]) { z-index: 2000; } /* no Popover API */
  [part="panel"][hidden] { display: none; }
  [part="close"] {
    position: absolute;
    top: 5px;
    right: 5px;
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    padding: 0;
    border: 0;
    border-radius: 5px;
    background: none;
    color: inherit;
    font: 16px/1 ui-sans-serif, system-ui, sans-serif;
    cursor: pointer;
    opacity: 0;
    pointer-events: none;
  }
  .is-pinned [part="close"] { opacity: 0.55; pointer-events: auto; }
  [part="close"]:hover { opacity: 1; background: color-mix(in srgb, currentColor 10%, transparent); }
  [part="close"]:focus-visible { opacity: 1; outline: 2px solid var(--tangle-accent); }
  [part="body"] ::slotted(:first-child) { margin-top: 0; }
  [part="body"] ::slotted(:last-child) { margin-bottom: 0; }
`;

const POPOVER_CORNERS = ["top-left", "top-right", "bottom-left", "bottom-right"];

/**
 * Which trigger a <t-popover> gets: the element `for` names, else a child with
 * slot="label" (`slotted` says there is one), else the `label` text. `corner` puts
 * the trigger in that corner of the parent, as an icon: an ⓘ unless there's a label.
 * In the text, without any label, it's `missing` and falls back to an ⓘ too. A
 * corner it doesn't know is `badCorner`, and means no corner.
 */
export function popoverTrigger({ for: target, label, slotted = false, corner = null } = {}) {
  if (target) return { kind: "for", id: target };
  const at = POPOVER_CORNERS.includes(corner) ? corner : null;
  const how = { kind: "label", text: slotted ? "" : label || "ⓘ", slotted, corner: at };
  if (corner && !at) how.badCorner = true;
  if (!slotted && !label && !at) how.missing = true;
  return how;
}

let popoverCount = 0;

// <t-popover label="serial fraction">A note, with live <t-out expr="x"></t-out> values.</t-popover>
// Shows its label where it sits, underlined, and its contents in a popover: hover
// or focus the label to peek, click to pin it open. A child with slot="label", such
// as a <t-out>, can be the label instead. `corner="top-right"` (or another corner)
// puts an ⓘ, or the label, in that corner of the parent instead, as an icon.
// `for="id"` makes any element on the page the trigger. `side` (bottom, top, left
// or right) is where the popover goes. The children stay where they are in the DOM
// (they're slotted into a shadow root), so they keep their scope.
export class TPopover extends Base {
  connectedCallback() {
    if (!this.shadowRoot) this.build();
    const how = popoverTrigger({
      for: this.getAttribute("for"),
      label: this.getAttribute("label"),
      slotted: [...this.children].some((el) => el.slot === "label"),
      corner: this.getAttribute("corner"),
    });
    let trigger = this._own;
    if (how.kind === "for") {
      trigger = this.getRootNode().getElementById?.(how.id) ?? document.getElementById(how.id);
      if (!trigger) {
        console.error(`tangle: <t-popover for="${how.id}"> found no element with that id`, this);
        trigger = this._own;
        this.removeAttribute("for");
      } else if (trigger.tabIndex < 0 && !trigger.hasAttribute("tabindex")) {
        trigger.tabIndex = 0;
      }
    }
    this._own.hidden = trigger !== this._own;
    const named = this.getAttribute("aria-label");
    if (trigger === this._own) {
      if (how.missing) console.error('tangle: <t-popover> needs a label="…", a slot="label" child, a corner="…" or a for="…"', this);
      if (how.badCorner) {
        console.error(`tangle: <t-popover> corner must be one of ${POPOVER_CORNERS.join(", ")}`, this);
        this.removeAttribute("corner");
      }
      this._own.className = "label";
      this._text.textContent = how.text;
      // Words and slotted content name the trigger themselves; a bare ⓘ doesn't.
      const name = named ?? (how.text === "ⓘ" ? "More information" : null);
      if (name) this._own.setAttribute("aria-label", name);
      else this._own.removeAttribute("aria-label");
      // The corner is the parent's, so the parent needs to be a positioned box.
      const box = this.parentElement;
      if (how.corner && box && getComputedStyle(box).position === "static") box.style.position = "relative";
    }
    trigger.setAttribute("aria-haspopup", "dialog");
    this._panel.setAttribute("aria-label", named ?? (how.text && how.text !== "ⓘ" ? how.text : "More information"));
    this.release();
    if (trigger !== this._own) {
      // The page's styles mark it: clickable, and underlined like a label when it's text.
      trigger.classList.add("t-popover-for");
      trigger.classList.toggle("is-inline", getComputedStyle(trigger).display.startsWith("inline"));
      this._target = trigger;
    }
    this._ctl = attachPopover(trigger, this._panel, {
      side: this.getAttribute("side") ?? (how.corner?.startsWith("bottom") ? "top" : "bottom"),
      close: this._close,
      onState: (state) => this.toggleAttribute("open", state !== "closed"),
    });
  }

  disconnectedCallback() {
    this.release();
  }

  /** Detaches from the trigger, if it's attached to one. */
  release() {
    this._ctl?.destroy();
    this._ctl = null;
    this._target?.classList.remove("t-popover-for", "is-inline");
    this._target = null;
  }

  /** Opens the popover: pinned, or just peeking. */
  open(pinned = true) {
    this._ctl?.open(pinned);
  }

  close() {
    this._ctl?.close();
  }

  build() {
    const root = this.attachShadow({ mode: "open" });
    const id = `t-popover-${++popoverCount}`;
    root.innerHTML = `<style>${POPOVER_CSS}</style><span part="trigger" role="button" tabindex="0" aria-controls="${id}"><span></span><slot name="label"></slot></span><div part="panel" id="${id}" role="dialog"><button part="close" type="button" aria-label="Close">×</button><div part="body"><slot></slot></div></div>`;
    this._own = root.querySelector('[part="trigger"]');
    this._text = this._own.firstChild;
    this._panel = root.querySelector('[part="panel"]');
    this._close = root.querySelector('[part="close"]');
  }
}
