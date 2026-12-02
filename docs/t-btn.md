# `<t-btn>`

A button with vangle's look. Pressing it can run a simulation again, flip a setting on or off,
or do whatever your own script says, and it tells the page when the reader is on it.

<t-scope class="example" data-show-source="open">
  <p class="btn-row">
    <t-btn name="throws" variant="primary">Throw again</t-btn>
    <t-btn toggle name="more">10× the darts</t-btn>
    <t-btn hover="peek">Hover me</t-btn>
  </p>
  <t-let name="n" expr="more ? 10000 : 1000"></t-let>
  <t-let name="pi" expr="estimatePi(n, throws)"></t-let>
  <p class="btn-readout">π ≈ <t-out expr="pi" format="%.3f"></t-out> from <t-out expr="n" format="%,d"></t-out> darts, throw <t-out expr="throws + 1"></t-out>, peek: <t-out expr="peek"></t-out></p>
</t-scope>

<script type="module" data-show-source="open">
  import { registerFunction } from "../tangle.js";

  // Darts at a unit square: the share inside the quarter circle is π/4. `throws` isn't used,
  // but because the expression passes it, every press throws a new set.
  registerFunction("estimatePi", (n, throws) => {
    let inside = 0;
    for (let i = 0; i < n; i++) if (Math.random() ** 2 + Math.random() ** 2 < 1) inside++;
    return (4 * inside) / n;
  });
</script>

<style data-show-source>
  .btn-row { display: flex; flex-wrap: wrap; gap: 0.5rem; }
  /* A readout that changes on a press or a hover gets a line of its own, so it never moves the page. */
  .btn-readout { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
</style>

There are three kinds of button here:

- **A press counts.** `name="throws"` puts the number of presses in the page variable `throws`,
  which other elements read. It starts at `0`, or at the variable's value if something already
  declared it, such as `<t-var name="seed" value="1">`. Anything that reads `throws` runs
  again on each press, so passing it to a function is how a button re-runs a simulation.
- **A toggle.** With `toggle`, the variable is `true` or `false` and a press flips it. The button
  looks pushed in while it's on, and setting the variable from code updates it.
- **Hover.** `hover="peek"` makes `peek` `true` while the pointer, or the keyboard, is on the
  button, and `false` otherwise.

For a second after a press, a ring around the button fades out, so the reader sees their press
land even when the result looks the same. Tab reaches the button, and Enter or Space presses it.

## Attributes

| Attribute | Default | Description |
|---|---|---|
| `name` | | The variable a press changes. It adds one per press, or flips between `true` and `false` with `toggle`. Without it, a press only fires `click`. |
| `toggle` | | Makes the button an on/off switch. It works without a `name` too: read `el.pressed`. |
| `pressed` | | A toggle that starts on. |
| `hover` | | A variable that is `true` while the button is hovered or has keyboard focus, and `false` otherwise. |
| `variant` | | `primary` draws the button in the accent color, for the main action. |
| `disabled` | | Greys the button out. It can't be pressed, focused or hovered. From JavaScript, `el.disabled = true`. |

## Events and classes

| Event | When |
|---|---|
| `click` | The reader pressed it, with the pointer, Enter or Space. Not while it's `disabled`. The `name` variable has already changed when your listener runs. |
| `t-hover` | The hover state changed. `event.detail.hover` is `true` when the reader arrives and `false` when they leave. It bubbles, so one listener on a container hears all its buttons. |

| Class | While |
|---|---|
| `is-hovered` | The pointer or the keyboard is on it (also `el.hovering`). |
| `is-on` | A toggle is on (also `el.pressed`, and `aria-pressed`). |
| `is-recent` | The second after a press. |

## Preview on hover {#preview}

Hovering a button can show what pressing it would do. Here each button previews a planet's
gravity with [`scope.preview`](javascript.md#scopes), leaving it puts the old value back with
`scope.revert`, and pressing it keeps the value with `scope.commit`:

<t-scope class="example" id="fall" data-show-source="open">
  <t-var name="g" value="9.81"></t-var>
  <p>A stone dropped from <t-num name="height" min="1" max="100">20</t-num> m lands after</p>
  <p class="btn-readout"><t-out expr="Math.sqrt(2 * height / g)" format="%.2f"></t-out> s, where gravity is <t-out expr="g" format="%.2f"></t-out> m/s².</p>
  <p class="btn-row">
    <t-btn data-g="3.7">Mercury</t-btn>
    <t-btn data-g="9.81">Earth</t-btn>
    <t-btn data-g="1.62">Moon</t-btn>
    <t-btn data-g="3.72">Mars</t-btn>
    <t-btn data-g="24.79">Jupiter</t-btn>
  </p>
</t-scope>

<script type="module" data-show-source="open">
  import { scopeOf } from "../tangle.js";

  const fall = document.querySelector("#fall");
  const scope = scopeOf(fall);
  for (const btn of fall.querySelectorAll("t-btn")) {
    btn.addEventListener("t-hover", (event) => {
      if (event.detail.hover) scope.preview("g", Number(btn.dataset.g));
      else scope.revert("g");
    });
    btn.addEventListener("click", () => scope.commit("g"));
  }
</script>

The [matrix gallery page](gallery-matrix.md) does the same with animated presets.

## Styling

Hover, press and a toggle that's on shade the button in its own text color, without a colored
fill. `--tangle-accent`, or `--tangle-color` if you set one on it or a parent, colors the focus
ring, the ring after a press and a `primary` button. `--tangle-surface` is its background. Its
label never wraps and its digits have equal widths, so a label like `Step 9` → `Step 10` doesn't
shift what's around it. If a label changes length, such as Play → Pause, give the button a
`min-width` that fits the longest one.

```css
t-btn.danger { --tangle-color: #c9382b; }
```
