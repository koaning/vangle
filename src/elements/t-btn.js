import { NAME_RE } from "../core/scope.js";
import { TangleElement, declareMeta } from "../core/element.js";

// How long a button shows that it was just pressed, in milliseconds.
const RECENT_MS = 1000;

// <t-btn name="seed">Throw again</t-btn>   <t-btn toggle name="sound" pressed>Sound</t-btn>
// A button with vangle's look. A press is an ordinary `click`, from the mouse or from
// Enter and Space, so the page's own listener can say what it does. With a `name`, a
// press adds one to that variable, so whatever reads it runs again; with `toggle`, the
// variable is true or false and a press flips it. For a second after a press the button
// has the class is-recent. While the pointer is over it, or the keyboard is on it, it has
// the class is-hovered, `hover` names a variable that is true, and it fires `t-hover`.
export class TBtn extends TangleElement {
  static observedAttributes = ["disabled"];

  connectedCallback() {
    this.setAttribute("role", "button");
    this.hovering = false;
    // Kept, so that leaving the page still clears the variable in the scope it was in.
    this._scope = this.scope;
    const hover = this.attrName("hover");
    if (hover) declareMeta(this._scope, hover, {}, false);
    const name = this.attrName("name");
    if (name) this.declare(name, this.toggle ? this.hasAttribute("pressed") : 0);
    else if (this.toggle) this._on = this.hasAttribute("pressed");
    if (this.toggle) {
      if (name) this.watch((s) => this.showPressed(s.get(name) === true));
      else this.showPressed(this._on);
    }
    this.syncDisabled();
    if (this._handlers) return;
    this._handlers = {
      pointerenter: () => this.setHover(true),
      pointerleave: () => this.setHover(this.matches(":focus-visible")),
      focus: () => this.setHover(this.matches(":focus-visible") || this.matches(":hover")),
      blur: () => this.setHover(this.matches(":hover")),
      keydown: (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        if (!event.repeat) this.click();
      },
    };
    for (const [type, fn] of Object.entries(this._handlers)) this.addEventListener(type, fn);
    // Capture runs before the page's own click listeners, so they already see the new value,
    // and a disabled button's click stops here.
    this.addEventListener(
      "click",
      (event) => (this.disabled ? event.stopImmediatePropagation() : this.press()),
      { capture: true },
    );
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.setHover(false);
  }

  attributeChangedCallback() {
    if (this.isConnected) this.syncDisabled();
  }

  /** The variable an attribute names, or null (with a console error if it isn't a valid name). */
  attrName(attr) {
    const name = this.getAttribute(attr);
    if (!name) return null;
    if (NAME_RE.test(name)) return name;
    console.error(`tangle: <t-btn> needs a valid ${attr}="…"`, this);
    return null;
  }

  get toggle() {
    return this.hasAttribute("toggle");
  }
  get disabled() {
    return this.hasAttribute("disabled");
  }
  set disabled(on) {
    this.toggleAttribute("disabled", Boolean(on));
  }
  /** A toggle's state. */
  get pressed() {
    const name = this.getAttribute("name");
    return name && this._scope ? this._scope.peek(name) === true : Boolean(this._on);
  }

  syncDisabled() {
    const off = this.disabled;
    this.tabIndex = off ? -1 : 0;
    this.setAttribute("aria-disabled", String(off));
    if (off) this.setHover(false);
  }

  /** A press: a toggle flips, a named button counts, and either shows it was just pressed. */
  press() {
    const name = this.attrName("name");
    if (this.toggle) {
      const on = !this.pressed;
      if (name) this._scope.set(name, on);
      else this.showPressed((this._on = on));
    } else if (name) {
      const n = Number(this._scope.peek(name));
      this._scope.set(name, Number.isFinite(n) ? n + 1 : 1);
    }
    this.flash();
  }

  showPressed(on) {
    this.setAttribute("aria-pressed", String(on));
    this.classList.toggle("is-on", on);
  }

  /** The class is-recent for a second, restarting its animation on every press. */
  flash() {
    this.classList.remove("is-recent");
    void this.offsetWidth;
    this.classList.add("is-recent");
    clearTimeout(this._recent);
    this._recent = setTimeout(() => this.classList.remove("is-recent"), RECENT_MS);
  }

  /** Hovered or not: updates the class, the `hover` variable and fires `t-hover`, on a change only. */
  setHover(on) {
    on = Boolean(on) && !this.disabled;
    if (on === Boolean(this.hovering)) return;
    this.hovering = on;
    this.classList.toggle("is-hovered", on);
    const name = this.attrName("hover");
    if (name) this._scope?.set(name, on);
    this.dispatchEvent(new CustomEvent("t-hover", { bubbles: true, detail: { hover: on } }));
  }
}
