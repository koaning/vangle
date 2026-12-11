import { NAME_RE } from "../core/scope.js";
import { parseNumber, formatValue } from "../core/format.js";
import { SliderElement } from "../core/slider.js";

// <t-slider2d x="a" y="b" x-min="0" x-max="10" y-min="0" y-max="10"></t-slider2d>
// A square pad that sets two variables: x from left to right, y from bottom to top.
// Like <t-slider>, its thumb glides to where the reader clicks. Each axis is declared
// from the attributes with its prefix (x-value, x-min, x-max, x-step, x-label, x-format),
// or by whatever else declares the variable.
export class TSlider2d extends SliderElement {
  connectedCallback() {
    const names = ["x", "y"].map((axis) => {
      const name = this.getAttribute(axis);
      if (name && NAME_RE.test(name)) return name;
      console.error(`tangle: <t-slider2d> needs a valid ${axis}="…"`, this);
      return null;
    });
    if (!names[0] || !names[1]) return;
    this._initial ??= ["x", "y"].map((axis) =>
      this.hasAttribute(`${axis}-value`) ? parseNumber(this.getAttribute(`${axis}-value`)) : undefined,
    );
    names.forEach((name, i) => this.declare(name, this._initial[i], i ? "y-" : "x-"));
    for (const dim of ["width", "height"]) {
      const size = this.getAttribute(dim);
      if (size) this.style[dim] = /^\d+(\.\d+)?$/.test(size) ? `${size}px` : size;
    }
    const color = this.getAttribute("color")?.trim().split(/\s+/);
    if (color?.length === 2) this.style.setProperty("--tangle-color", `light-dark(${color[0]}, ${color[1]})`);
    else if (color?.[0]) this.style.setProperty("--tangle-color", color[0]);
    if (!this._parts) {
      const part = (cls) => Object.assign(document.createElement("span"), { className: cls });
      this._parts = {
        area: part("tangle-pad-area"),
        across: part("tangle-pad-across"),
        down: part("tangle-pad-down"),
        thumb: part("tangle-pad-thumb"),
      };
      this._parts.area.append(this._parts.across, this._parts.down, this._parts.thumb);
      this.replaceChildren(this._parts.area);
    }
    this.setup(
      [
        { name: names[0], dir: "x" },
        { name: names[1], dir: "y" },
      ],
      this._parts.area,
      this._parts.thumb,
    );
  }

  describe(scope) {
    const [x, y] = this._axes.map(({ name }) => {
      const meta = scope.slot(name).meta.peek();
      return { label: meta.label ?? name, text: formatValue(scope.peek(name), meta.format, meta.step) };
    });
    this.setAttribute("role", "slider");
    this.setAttribute("aria-roledescription", "2D slider");
    this.setAttribute("aria-label", this.getAttribute("label") ?? `${x.label} and ${y.label}`);
    this.setAttribute("aria-valuetext", `${x.label} ${x.text}, ${y.label} ${y.text}`);
  }
}
