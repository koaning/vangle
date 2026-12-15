# `<t-slider2d>`

A square pad that sets two numbers at once: one from left to right, one from bottom to top. Like
[`<t-slider>`](t-slider.md), a click glides the thumb there, and the page moves along with it.
`duration="0"` turns the glide off: see [Without the glide](#without-the-glide).

<t-scope class="example">
  <t-tag tag='t-slider2d x="a" y="b" x-value="2" y-value="3"'>
    <t-num name="xmax" attr="x-max" min="1" max="100">10</t-num>
    <t-num name="ymax" attr="y-max" min="1" max="100">10</t-num>
    <t-num name="duration" min="0" max="3000" step="100">1000</t-num>
    <t-choice name="easing" options="ease-in-out, ease-out, ease-in, ease-out-back, ease, linear">ease-in-out</t-choice>
    <t-choice name="smooth" options="true, false">false</t-choice>
    <t-num name="width" min="80" max="300" step="10">160</t-num>
  </t-tag>
  <p class="slider-readout">a: <t-out expr="a" format="%.2f"></t-out>, b: <t-out expr="b" format="%.2f"></t-out></p>
</t-scope>

<style>
  .slider-readout { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
</style>

Change the attributes in the code, then click on the pad. This uses [`<t-tag>`](t-tag.md).
`x="a"` puts the left-to-right position in a page variable called `a`, and `y="b"` the
bottom-to-top position in `b`. The readout below reads both.

## On a page

<t-scope class="example" data-show-source="open">
  <div class="pad-row">
    <t-slider2d x="vx" y="vy" x-value="12" y-value="9" x-min="0" x-max="25" y-min="0" y-max="25" smooth></t-slider2d>
    <t-obsplot class="pad-chart">
      <script type="text/plain">
      {
        height: 200,
        x: { domain: [0, 130], label: "Distance (m)" },
        y: { domain: [0, 33], label: "Height (m)" },
        marks: [
          Plot.ruleY([0]),
          Plot.line(d3.range(0, 1.0001, 0.01), {
            x: (s) => vx * s * flight,
            y: (s) => vy * s * flight - 9.81 * (s * flight) ** 2 / 2,
            stroke: "var(--tangle-accent)",
            strokeWidth: 2
          })
        ]
      }
      </script>
    </t-obsplot>
  </div>
  <t-let name="flight" expr="2 * vy / 9.81"></t-let>
  <p class="pad-readout">Thrown at <t-num name="vx" format="%d m/s"></t-num> across and
    <t-num name="vy" format="%d m/s"></t-num> up, the ball lands
    <t-out expr="vx * flight" format="%.1f m"></t-out> away.</p>
</t-scope>

<style data-show-source>
  .pad-row { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; }
  .pad-chart { flex: 1 1 16rem; min-width: 0; }
  /* The readout changes as the thumb glides: one line of its own, so the page never moves. */
  .pad-readout { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
</style>

Here the pad sets `vx` and `vy`, the ball's speed across and up. The `<t-num>`s in the sentence
show the same two variables, and dragging them moves the pad's thumb too.

## Without the glide {#without-the-glide}

<t-scope class="example" data-show-source="open">
  <t-slider2d x="w" y="h" x-value="6" y-value="4" x-min="1" x-max="10" y-min="1" y-max="10" width="140" duration="0"></t-slider2d>
  <p class="pad-readout">A <t-num name="w" format="%d m"></t-num> by <t-num name="h" format="%d m"></t-num>
    room has <t-out expr="w * h" format="%d m²"></t-out> of floor.</p>
</t-scope>

With `duration="0"`, a click puts the thumb where you clicked, and both variables go straight to
their new values. When something else changes them, like the `<t-num>`s here, the thumb is
already there, with or without `duration`.

## Attributes

| Attribute | Default | Description |
|---|---|---|
| `x`, `y` | *required* | The two variables: `x` grows to the right, `y` grows upward. |
| `x-value`, `y-value` | | The starting values. Leave one out when another element declares that variable. |
| `x-min`, `x-max`, `y-min`, `y-max` | `0`, `100` | The edges of the pad. They're also the variables' ranges. |
| `x-step`, `y-step` | `1` | The values land on multiples of these. They're also how far an arrow key moves. |
| `smooth` | | While the thumb moves, both values take in-between values too (to a hundredth of a step), so what reads them changes on every frame, as on [`<t-slider>`](t-slider.md). |
| `x-format`, `y-format` | from the step | How screen readers hear the values. See [formats](expressions.md#formats). |
| `x-label`, `y-label` | the names | What screen readers call each variable. |
| `duration` | `1000` | How long the glide takes, in milliseconds. `0` turns the glide off: a click jumps straight there. |
| `easing` | `ease-in-out` | The glide's curve, as on [`<t-slider>`](t-slider.md): `ease-in-out`, `ease-out`, `ease-in`, `ease`, `linear`, `ease-out-back`, or a CSS `cubic-bezier(…)`. |
| `width`, `height` | `200` | The pad's size, in pixels or any CSS length. Without a `height`, it's square. |
| `color` | accent color | A CSS color, or two (`"#246bce #75a7ff"`) for light and dark mode, for the thumb and the lines. |
| `label` | "x and y" | The accessible name of the pad as a whole. |

The prefixed attributes are the same as [`<t-num>`](t-num.md)'s, so each axis can also be
declared somewhere else, for example by a `<t-var name="vx" min="0" max="25">`.

## Interaction

| Input | Effect |
|---|---|
| Click on the pad | The thumb glides to that spot over `duration` milliseconds. |
| Click and keep dragging | The glide bends toward the pointer and lands on it, and from then on the thumb follows the pointer exactly. |
| Drag the thumb | Moves it straight away, from where it was grabbed. |
| <kbd>←</kbd> <kbd>→</kbd> | One `x` step, at once. Hold <kbd>Shift</kbd> for ten. |
| <kbd>↑</kbd> <kbd>↓</kbd> | One `y` step, at once. Hold <kbd>Shift</kbd> for ten. |

Hovering the pad highlights every other place either variable appears.

## Notes

- With `smooth`, both variables change on every frame of a glide, so what reads them runs about
  60 times a second. A chart that's slow to draw can stutter. If it does, leave out `smooth`, or
  turn the glide off with `duration="0"` (see [Without the glide](#without-the-glide)).
- Readers who've asked their system for less motion (`prefers-reduced-motion`) get no glide.
- `max-width: 100%` keeps the pad inside a narrow column. Nothing about its size depends on the
  values.
- For assistive technology it's a `slider` described as a "2D slider", with an
  `aria-valuetext` such as "vx 12, vy 9".
- The thumb is placed with the CSS variables `--tangle-x` and `--tangle-y`, from `0` to `1`. The
  parts have the classes `tangle-pad-area`, `tangle-pad-thumb`, `tangle-pad-across` and
  `tangle-pad-down` (the two lines through the thumb), for your own styles.
