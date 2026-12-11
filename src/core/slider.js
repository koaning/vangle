import { untracked } from "./signals.js";
import { limits, snap } from "./format.js";
import { hover, active, keyOf, hasKey } from "./interaction.js";
import { TangleElement } from "./element.js";
import { startGlide, parseEasing, easeInOut } from "./glide.js";

// How long a slider's thumb takes to glide to where the reader clicked, in milliseconds.
export const GLIDE_MS = 1000;

// Shared by <t-slider> and <t-slider2d>: a thumb on an area, one variable per axis.
// A press on the area glides the thumb there; if the pointer stays down and moves,
// the glide bends toward it, and once it lands the thumb follows the pointer exactly.
// A press on the thumb itself drags it straight away. The variables run through every
// value on the way (previewed), and commit when the thumb has landed and the pointer is up.
// On the way they snap to their steps, or with the attribute smooth, to a hundredth of a step,
// so what reads them changes on every frame. Either way they land on a step.
// Subclasses declare their variables, build their parts and call setup(axes, area, thumb),
// where axes is [{ name, dir: "x" | "y" }]; describe(scope) sets their ARIA attributes.
export class SliderElement extends TangleElement {
  setup(axes, area, thumb) {
    Object.assign(this, { _axes: axes, _area: area, _thumb: thumb });
    const scope = this.scope;
    this._keys = axes.map((a) => keyOf(scope, a.name)).join(" ");
    this.dataset.tangleHover = this._keys;
    this.tabIndex = 0;
    this.watch((s) => {
      const values = axes.map((a) => (s.meta(a.name), Number(s.get(a.name))));
      untracked(() => {
        this.describe(s);
        if (!this._gesture) this.show(values);
      });
    });
    this.watch(() => {
      const h = hover.value;
      const act = active.value;
      const keys = axes.map((a) => keyOf(scope, a.name));
      this.classList.toggle("is-hot", keys.some((k) => hasKey(h, k)));
      this.classList.toggle("is-active", Boolean(this._gesture) || keys.some((k) => hasKey(act, k)));
    });
    if (this._listening) return;
    this._listening = true;
    this.addEventListener("pointerdown", (e) => this.onPress(e));
    this.addEventListener("pointermove", (e) => this.onMove(e));
    this.addEventListener("pointerup", (e) => this.onRelease(e));
    this.addEventListener("pointercancel", (e) => this.onRelease(e));
    this.addEventListener("keydown", (e) => this.onKey(e));
  }

  disconnectedCallback() {
    if (this._gesture) {
      this._glide?.handle?.cancel();
      this._glide = this._press = null;
      this.finish();
    }
    super.disconnectedCallback();
  }

  /** The glide's length in milliseconds, from the duration attribute. */
  get duration() {
    const ms = Number(this.getAttribute("duration"));
    return this.hasAttribute("duration") && Number.isFinite(ms) ? Math.max(0, ms) : GLIDE_MS;
  }

  /** The glide's curve, from the easing attribute: a name such as ease-out, or cubic-bezier(…). */
  get easing() {
    const text = this.getAttribute("easing");
    if (text == null) return easeInOut;
    const ease = parseEasing(text);
    if (!ease) console.error(`tangle: <${this.localName}> doesn't know easing="${text}"`, this);
    return ease ?? easeInOut;
  }

  /** Whether the values on the way are finer than the step. */
  get smooth() {
    return this.hasAttribute("smooth");
  }

  /** `values` snapped to each axis's step, or with `fine`, to a hundredth of it. */
  snapAll(values, fine = false) {
    return values.map((v, i) => {
      const meta = this.scope.slot(this._axes[i].name).meta.peek();
      return snap(v, fine ? { ...meta, step: limits(meta).step / 100 } : meta);
    });
  }

  /** The range an axis covers: the variable's min and max, else from 0 (or max − 100 for max ≤ 0) to 100. */
  range(name) {
    const { min, max, step } = limits(this.scope.slot(name).meta.peek());
    const lo = Number.isFinite(min) ? min : Number.isFinite(max) && max <= 0 ? max - 100 : 0;
    const hi = Number.isFinite(max) ? max : lo + 100;
    return { lo, hi, step };
  }

  clamp(values) {
    return values.map((v, i) => {
      const { lo, hi } = this.range(this._axes[i].name);
      return Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));
    });
  }

  /** The variables' values now: where the thumb is mid-gesture, else in the scope. */
  current() {
    return this._shown ?? this.clamp(this._axes.map((a) => Number(this.scope.peek(a.name))));
  }

  /** The values under the pointer (not clamped). */
  valuesAt(event) {
    const rect = this._area.getBoundingClientRect();
    return this._axes.map(({ name, dir }) => {
      const { lo, hi } = this.range(name);
      const u =
        dir === "x"
          ? (event.clientX - rect.left) / (rect.width || 1)
          : 1 - (event.clientY - rect.top) / (rect.height || 1);
      return lo + u * (hi - lo);
    });
  }

  /** Put the thumb at `values`, as the fractions --tangle-x and --tangle-y of the area. */
  show(values) {
    this._axes.forEach(({ name, dir }, i) => {
      const { lo, hi } = this.range(name);
      const u = hi > lo ? (values[i] - lo) / (hi - lo) : 0;
      this.style.setProperty(`--tangle-${dir}`, String(Math.max(0, Math.min(1, u || 0))));
    });
  }

  /** Mid-gesture: the thumb goes to `values` and the variables preview them, snapped. */
  move(values) {
    values = this.clamp(values);
    this._shown = values;
    this.show(values);
    this.preview(this.snapAll(values, this.smooth));
  }

  preview(values) {
    this._axes.forEach(({ name }, i) => {
      if (!Object.is(values[i], this.scope.peek(name))) this.scope.preview(name, values[i]);
    });
  }

  begin() {
    if (this._gesture) return;
    this._gesture = true;
    this.classList.add("is-active");
    active.value = this._keys;
  }

  /** The gesture is over: keep the values, and settle the thumb on them. */
  finish() {
    if (!this._gesture) return;
    this._gesture = false;
    // A smooth slider let go between two steps lands on the nearest.
    this.preview(this.snapAll(this.current()));
    this._shown = null;
    for (const { name } of this._axes) this.scope.commit(name);
    if (active.peek() === this._keys) active.value = null;
    this.classList.remove("is-active");
    this.show(this.current());
  }

  /** Glide from where the thumb is to `to`, finishing when it lands if the pointer is up. */
  glideTo(to) {
    this._glide?.handle?.cancel();
    const token = {};
    this._glide = token;
    const handle = startGlide({
      from: this.current(),
      to: this.snapAll(this.clamp(to)), // so it lands on a step
      duration: this.duration,
      ease: this.easing,
      frame: (values) => this.move(values),
      done: () => {
        if (this._glide !== token) return;
        this._glide = null;
        if (!this._press) this.finish();
      },
    });
    if (this._glide === token) token.handle = handle;
  }

  onPress(event) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    this.focus({ preventScroll: true });
    try {
      this.setPointerCapture(event.pointerId);
    } catch {}
    const from = this.current();
    const at = this.valuesAt(event);
    const onThumb = event.composedPath().includes(this._thumb);
    this.begin();
    // On the thumb, keep the pointer where it grabbed it, so the thumb doesn't jump.
    this._press = { id: event.pointerId, grab: onThumb ? at.map((v, i) => v - from[i]) : at.map(() => 0) };
    if (onThumb) {
      this._glide?.handle?.cancel();
      this._glide = null;
    } else {
      this.glideTo(at);
    }
  }

  onMove(event) {
    const press = this._press;
    if (!press || event.pointerId !== press.id) return;
    const to = this.clamp(this.valuesAt(event).map((v, i) => v - press.grab[i]));
    if (this._glide) this._glide.handle?.retarget(to);
    else this.move(to);
  }

  onRelease(event) {
    if (!this._press || event.pointerId !== this._press.id) return;
    this._press = null;
    if (!this._glide) this.finish();
  }

  // The arrow keys step at once, with Shift ten steps. A one-axis slider also glides
  // to its ends with Home and End, and ten steps with Page Up and Page Down.
  onKey(event) {
    if (event.altKey || event.metaKey || event.ctrlKey || this._press) return;
    const one = this._axes.length === 1;
    const big = event.shiftKey ? 10 : 1;
    const arrows = one
      ? { ArrowRight: [1], ArrowUp: [1], ArrowLeft: [-1], ArrowDown: [-1] }
      : { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    const steps = this._axes.map((a) => this.range(a.name).step);
    const now = this._axes.map((a) => Number(this.scope.peek(a.name)));
    let glideTo = null;
    if (arrows[event.key]) {
      this._glide?.handle?.cancel();
      this._glide = null;
      const next = this.clamp(now.map((v, i) => v + arrows[event.key][i] * steps[i] * big));
      this._axes.forEach(({ name }, i) => {
        const value = snap(next[i], this.scope.slot(name).meta.peek());
        if (this._gesture) this.scope.preview(name, value);
        else this.scope.set(name, value);
      });
      this._shown = null;
      this.finish();
    } else if (one && (event.key === "Home" || event.key === "End")) {
      const { lo, hi } = this.range(this._axes[0].name);
      glideTo = [event.key === "Home" ? lo : hi];
    } else if (one && (event.key === "PageUp" || event.key === "PageDown")) {
      glideTo = [now[0] + (event.key === "PageUp" ? 10 : -10) * steps[0]];
    } else {
      return;
    }
    event.preventDefault();
    if (glideTo) {
      this.begin();
      this.glideTo(glideTo);
    }
  }
}
