import { parseNumber, formatValue } from "../core/format.js";
import { validName } from "../core/element.js";
import { decorate } from "../core/interaction.js";
import { SliderElement } from "../core/slider.js";

// <t-slider name="speed" value="90" min="30" max="130" step="5"></t-slider>
// A slider whose thumb glides to where the reader clicks, over `duration` milliseconds,
// and the variable runs through the values on the way. Without a value it's another
// view of a variable declared elsewhere.
export class TSlider extends SliderElement {
  connectedCallback() {
    const name = validName(this);
    if (!name) return;
    if (this.hasAttribute("value")) this._initial ??= parseNumber(this.getAttribute("value"));
    this.declare(name, this._initial);
    if (!this._parts) {
      const part = (cls) => Object.assign(document.createElement("span"), { className: cls });
      this._parts = { track: part("tangle-slider-track"), fill: part("tangle-slider-fill"), thumb: part("tangle-slider-thumb") };
      this._parts.track.append(this._parts.fill, this._parts.thumb);
      this.replaceChildren(this._parts.track);
    }
    this.setup([{ name, dir: "x" }], this._parts.track, this._parts.thumb);
  }

  describe(scope) {
    const name = this._axes[0].name;
    const meta = scope.slot(name).meta.peek();
    decorate(this, scope, name);
    this.setAttribute("aria-valuetext", formatValue(scope.peek(name), meta.format, meta.step));
  }
}
