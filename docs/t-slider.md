# `<t-slider>`

A slider for a number. When the reader clicks on the track, the thumb glides there instead of
jumping, and everything that reads the number moves along with it. `duration="0"` turns the glide
off: see [Without the glide](#without-the-glide).

<t-scope class="example">
  <t-tag tag='t-slider name="level" value="2"'>
    <t-num name="min" min="-10" max="10">0</t-num>
    <t-num name="max" min="1" max="100">10</t-num>
    <t-choice name="step" options="1, 0.5, 0.1, 2">1</t-choice>
    <t-num name="duration" min="0" max="3000" step="100">1000</t-num>
    <t-choice name="easing" options="ease-in-out, ease-out, ease-in, ease-out-back, ease, linear">ease-in-out</t-choice>
    <t-choice name="smooth" options="true, false">false</t-choice>
  </t-tag>
  <p class="slider-readout">level: <t-out expr="level" format="%.2f"></t-out></p>
</t-scope>

Change the attributes in the code, then click on the track. This uses [`<t-tag>`](t-tag.md).
`name="level"` puts the slider's value in a page variable called `level`, which the readout
below it reads.

## On a page

<t-scope class="example" data-show-source="open">
  <p class="slider-row">Launch angle
    <t-slider name="angle" value="20" min="5" max="85" smooth></t-slider>
    <t-num name="angle" format="%d°"></t-num></p>
  <t-let name="rad" expr="angle * Math.PI / 180"></t-let>
  <t-let name="flight" expr="2 * 20 * Math.sin(rad) / 9.81"></t-let>
  <p class="slider-readout">At 20 m/s the ball flies for <t-out expr="flight" format="%.2f s"></t-out>
    and lands <t-out expr="20 * Math.cos(rad) * flight" format="%.1f m"></t-out> away.</p>
  <t-obsplot>
    <script type="text/plain">
    {
      height: 220,
      x: { domain: [0, 42], label: "Distance (m)" },
      y: { domain: [0, 21], label: "Height (m)" },
      marks: [
        Plot.ruleY([0]),
        Plot.line(d3.range(0, 1.0001, 0.01), {
          x: (s) => 20 * Math.cos(rad) * s * flight,
          y: (s) => 20 * Math.sin(rad) * s * flight - 9.81 * (s * flight) ** 2 / 2,
          stroke: "var(--tangle-accent)",
          strokeWidth: 2
        })
      ]
    }
    </script>
  </t-obsplot>
</t-scope>

<style data-show-source>
  .slider-row { display: flex; align-items: center; gap: 0.6em; }
  /* The readout changes as the thumb glides: one line of its own, so the page never moves. */
  .slider-readout { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
</style>

By default the glide is slow to start and slow to arrive (`easing="ease-in-out"`), and the variable passes through
the values on the way, so the `<t-out>`s count along and the chart sweeps through the arcs in
between. Without `smooth`, those values are multiples of `step`, and near the start and end of a
glide, where it's slow, the chart only changes every few frames. With `smooth`, they're finer than
the step, so the chart moves on every frame. Either way the slider lands on a multiple of `step`.

The `<t-num>` next to it has the same `name`, so it's a second handle on the same variable,
`angle`: either one can change it, and everything else on the page reads it.

## Without the glide {#without-the-glide}

<t-scope class="example" data-show-source="open">
  <p class="slider-row">Mass
    <t-slider name="mass" value="40" min="0" max="100" duration="0"></t-slider>
    <t-num name="mass" format="%d kg"></t-num></p>
  <p class="slider-readout">Its weight on Earth is <t-out expr="mass * 9.81" format="%.0f N"></t-out>.</p>
</t-scope>

With `duration="0"`, the slider never moves on its own. A click puts the thumb where you clicked,
and the variable goes straight to that value without passing through the ones in between, so
whatever reads it only runs once.

No slider eases toward a value it didn't set itself. When something else changes the variable,
like the `<t-num>` here, the thumb is already there. That holds with or without `duration`. A
slider only glides for its own clicks and for Home, End, Page Up and Page Down.

## Attributes

| Attribute | Default | Description |
|---|---|---|
| `name` | *required* | The variable the slider shows and changes. |
| `value` | | The starting value. Without it, the slider is another view of a variable declared elsewhere, such as by a `<t-num>` or a `<t-var>`. |
| `min`, `max` | `0`, `100` | The two ends of the track. They're also the variable's range, as on [`<t-num>`](t-num.md). |
| `step` | `1` | The value lands on a multiple of it. It's also how far an arrow key moves. |
| `smooth` | | While the thumb moves, the value takes in-between values too (to a hundredth of a step), so what reads it changes on every frame. A `format` keeps the readouts tidy. |
| `duration` | `1000` | How long the glide takes, in milliseconds. `0` turns the glide off: a click jumps straight there. |
| `easing` | `ease-in-out` | The glide's curve: `ease-in-out` (slow to leave and to arrive), `ease-out` (fast to leave, slow to arrive), `ease-in`, `ease`, `linear`, `ease-out-back` (runs a little past the spot and comes back), or any CSS `cubic-bezier(x1, y1, x2, y2)`. |
| `format` | from `step` | How screen readers hear the value. See [formats](expressions.md#formats). |
| `color` | accent color | A CSS color, or two (`"#246bce #75a7ff"`) for light and dark mode. Every place the variable appears uses it. |
| `label` | the name | The accessible name screen readers announce. |
| `previous` | | A variable that holds the value from before the last glide or drag. It updates once the thumb has landed. |

## Interaction

| Input | Effect |
|---|---|
| Click on the track | The thumb glides to that spot over `duration` milliseconds. |
| Click and keep dragging | The glide bends toward the pointer and lands on it, and from then on the thumb follows the pointer exactly. |
| Drag the thumb | Moves it straight away, from where it was grabbed. |
| <kbd>→</kbd> <kbd>↑</kbd> / <kbd>←</kbd> <kbd>↓</kbd> | One step up or down, at once. Hold <kbd>Shift</kbd> for ten steps. |
| <kbd>Home</kbd> / <kbd>End</kbd> | Glides to `min` or `max`. |
| <kbd>Page Up</kbd> / <kbd>Page Down</kbd> | Glides ten steps up or down. |

Hovering the slider highlights every other place its variable appears, as hovering a `<t-num>`
does.

## Notes

- During a glide, everything that reads the variable can run once per frame, about 60 times a
  second (with `smooth`, it does). A chart that's slow to draw can stutter. If it does, leave out
  `smooth` or use a larger `step` to give it fewer values to draw, or turn the glide off with
  `duration="0"` (see [Without the glide](#without-the-glide)).
- Readers who've asked their system for less motion (`prefers-reduced-motion`) get no glide.
- The slider is `12em` wide and as tall as a line of text. Set its `width` in CSS to change it.
  Nothing about its size depends on the value, so it never moves the text around it.
- For assistive technology it's a `slider`, with `aria-valuenow`, `aria-valuemin`,
  `aria-valuemax` and `aria-valuetext`.
- Its thumb is placed with the CSS variable `--tangle-x`, from `0` at `min` to `1` at `max`, and
  its parts have the classes `tangle-slider-track`, `tangle-slider-fill` and
  `tangle-slider-thumb`, for your own styles.
- For two numbers at once, use [`<t-slider2d>`](t-slider2d.md).
