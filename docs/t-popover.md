# `<t-popover>`

A note that opens from a word, a number or an icon, without moving the page. Its contents
can be live elements: numbers that update and numbers you drag.

<t-scope class="example" data-show-source="open">
  <p>A program that spends <t-num name="s" min="0.5" max="50" step="0.5" format="%.1f%%">5</t-num>
    of its time on serial work never runs more than
    <t-popover><t-out slot="label" expr="100 / s" format="%.0f×"></t-out>
      With endless cores, the parallel part takes no time at all, and only the serial part is
      left: <t-out expr="s" format="%.1f%%"></t-out> of the time it took on one core. So the
      speedup can't pass 1 / <t-out expr="s / 100" format="%.3f"></t-out> =
      <t-out expr="100 / s" format="%.1f×"></t-out>, however many cores you add.
    </t-popover> faster.</p>
</t-scope>

## In text, underline

In running text, the trigger is the words or the number the note is about, with a dotted
underline. `label` sets the words:

<t-scope class="example" data-show-source="open">
  <p>Amdahl's law is about the <t-popover label="serial fraction">The share of a program's run time,
    on one core, spent on work that can't be split across cores: steps that wait for each other,
    or a sync where every core has to agree.</t-popover> of a program.</p>
</t-scope>

For a live number, put a `<t-out>` with `slot="label"` inside the `<t-popover>`, as in the
example at the top. Or point `for` at the `id` of an element elsewhere on the page. It gets the
same pointer cursor, and a dotted underline when it's text:

<t-scope class="example" data-show-source="open">
  <p>On <t-num name="cores" min="1" max="1024" format="%,d">16</t-num> cores, with
    <t-num name="s" min="0" max="50" step="0.5" format="%.1f%%">5</t-num> serial work, it runs
    <t-out id="speedup" expr="1 / (s / 100 + (1 - s / 100) / cores)" format="%.1f×"></t-out> faster.</p>
  <t-popover for="speedup">
    <t-math>1 / \left(\val[%.3f]{s / 100} + \frac{\val[%.3f]{1 - s / 100}}{\val[%,d]{cores}}\right) = \val[%.2f]{1 / (s / 100 + (1 - s / 100) / cores)}</t-math>
  </t-popover>
</t-scope>

Inside a paragraph, the contents can only be text and inline elements, such as `<t-out>`,
`<t-num>`, `<t-math>` (`display` too), `<br>` and `<code>`. A `<p>`, `<div>` or list would end the
paragraph, because that's how HTML parses it. For longer contents, put a `<t-popover for>` after
the paragraph.

## Icons go in a corner

An icon fits where there's no sentence to underline: the corner of a chart or a box that needs
some context. `corner="top-right"` puts an ⓘ in that corner of the `<t-popover>`'s parent:

<t-scope class="example" data-show-source="open">
  <div class="card">
    <t-popover corner="top-right" aria-label="About this chart">
      <p>The solid line is the speedup, and the dashed line is perfect scaling: twice the cores, twice
        the speed.</p>
      <p>The gap between them is what the serial part costs. On 64 cores, it runs
        <t-out expr="1 / (s / 100 + (1 - s / 100) / 64)" format="%.1f×"></t-out> faster, not 64×.</p>
    </t-popover>
    <p class="title">Speedup at <t-num name="s" min="0" max="50" step="0.5" format="%.1f%%">5</t-num> serial work</p>
    <t-obsplot>
      <script type="text/plain">
      {
        height: 180,
        x: { domain: [1, 64], label: "Cores" },
        y: { domain: [0, 64], label: "Speedup", grid: true },
        marks: [
          Plot.line([[1, 1], [64, 64]], { stroke: "currentColor", strokeOpacity: 0.35, strokeDasharray: "4 4" }),
          Plot.line(d3.range(1, 65), { x: (n) => n, y: (n) => 1 / (s / 100 + (1 - s / 100) / n), stroke: "var(--tangle-accent)", strokeWidth: 2.5 }),
        ],
      }
      </script>
    </t-obsplot>
  </div>
</t-scope>

<style data-show-source>
  .card { padding: 10px 14px; border: 1px solid color-mix(in srgb, currentColor 15%, transparent); border-radius: 8px; }
  .card .title { margin: 0 2em 4px 0; font-weight: 600; }
</style>

The corners are `top-right`, `top-left`, `bottom-right` and `bottom-left`. The parent becomes a
positioned box if it isn't one, so leave some padding there for the icon. In a corner, the
trigger isn't underlined. It's the `label` if there is one, such as `label="?"`, or a child with
`slot="label"`, such as your own `<svg>`. Without a `width`, an SVG is as big as the text, and
`currentColor` gives it the text's color, which turns to the accent color on hover:

```html
<t-popover corner="top-right" aria-label="About this chart">
  <svg slot="label" viewBox="0 0 16 16" fill="none" stroke="currentColor">…</svg>
  The note.
</t-popover>
```

## Attributes

| Attribute | Default | Description |
|---|---|---|
| `label` | | What the reader hovers or clicks, underlined. A child with `slot="label"`, such as a `<t-out>` or an `<svg>`, takes its place. |
| `corner` | | `top-right`, `top-left`, `bottom-right` or `bottom-left`: puts the trigger in that corner of the parent, as an icon without an underline. It's an ⓘ unless there's a label. |
| `for` | | The `id` of the element that triggers the popover. The `<t-popover>` itself then shows nothing in place. |
| `side` | `bottom` | Where the popover opens: `bottom`, `top`, `left` or `right`. It flips to the other side when there's more room there. In a bottom corner, it's `top`. |
| `aria-label` | | What a screen reader calls the trigger and the popover. It defaults to the label, and to "More information" for the ⓘ. |

From JavaScript, `el.open()` pins the popover open, `el.open(false)` only peeks, and
`el.close()` closes it. While it's open, the element has the `open` attribute.

## Opening and closing

- **Peek:** hover the trigger, or reach it with the keyboard. The popover stays open while the
  pointer is on the trigger or on the popover, so you can move into it to select text or click
  a link. It closes shortly after the pointer leaves both.
- **Pin:** click the trigger, or press Enter on it. Pressing inside a peeking popover pins it too,
  so you can drag a number in it. A pinned popover has a colored border and a ×, and stays open
  while you click and drag elsewhere.
- **Close:** Esc, the ×, or another click on the trigger.
- **Touch screens** have no hover, so a tap pins the popover.

The popover opens in the browser's top layer, so it never pushes the rest of the page around.
Its contents stay where you wrote them in the page, so they use the variables of the
[`<t-scope>`](t-scope.md) around the `<t-popover>`.

## Styling

The popover is in a shadow root, so you style it through its parts: `t-popover::part(panel)` for
the box, `::part(trigger)` for the label or the icon, and `::part(close)` for the ×. The contents
are ordinary page elements and take the page's styles.

```css
t-popover::part(panel) { max-width: 20rem; }
```
