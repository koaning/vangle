# `<t-story>`

A story told in steps. Each step is a box in a chain, and the story of the active step sits
next to the chain. The reader moves through it by clicking a box or with the buttons on its
bar, and the page never scrolls by itself. With `name`, the step is a variable, so charts
can change with the story.

<t-scope class="example jump" data-show-source>
  <t-story name="step">
    <t-step>
      <header><strong>Free fall</strong><small>only gravity</small></header>
      <p>You jump from <t-num name="h0" min="1000" max="6000" step="100">4000</t-num> m. With
        nothing but gravity, you'd go 9.8 m/s faster every second and feel weightless the
        whole way. You'd hit the ground after <t-out expr="now.time" format="%.0f"></t-out> s,
        at <t-out expr="now.landing" format="%.0f"></t-out> m/s, or
        <t-out expr="now.landing * 3.6" format="%.0f"></t-out> km/h.</p>
    </t-step>
    <t-step arrow="add the air">
      <header><strong>Air</strong><small>drag grows with speed²</small></header>
      <p>The air pushes back, harder the faster you go, until it holds up your whole weight
        and you stop speeding up. Falling
        <t-choice name="pose" options="belly first:0.5, head first:0.3">belly first</t-choice>,
        with 90 kg of you and your gear, you top out at
        <t-out expr="now.top" format="%.0f"></t-out> m/s, or
        <t-out expr="now.top * 3.6" format="%.0f"></t-out> km/h. That's up high, where the air
        is thin: lower down it slows you a little. You'd still land after
        <t-out expr="now.time" format="%.0f"></t-out> s, far too fast.</p>
    </t-step>
    <t-step arrow="pull the cord">
      <header><strong>The parachute</strong><small>slows you to 20 km/h</small></header>
      <p>At <t-num name="pull" min="500" max="3000" step="50">1000</t-num> m you pull the cord.
        The canopy takes about four seconds to fill, and it slows you down hard: for a moment
        you feel <t-out expr="now.peak" format="%.1f"></t-out> times your weight. Then you
        drift down at <t-out expr="now.landing" format="%.1f"></t-out> m/s and land
        <t-out expr="now.time / 60" format="%.1f"></t-out> minutes after you jumped. Most of
        that time is under the canopy.</p>
    </t-step>
    <t-step arrow="let the wind blow">
      <header><strong>Wind</strong><small>carries you along</small></header>
      <p>Now a wind of <t-num name="wind" min="0" max="15">8</t-num> m/s blows. The air pushes
        you along with it, in free fall too, but you're under the canopy for minutes, and
        this one is round, so you can't steer. You land
        <t-out expr="now.drift" format="%.0f"></t-out> m downwind of where you jumped,
        <t-out expr="now.drift ? 100 * (1 - now.freefallDrift / now.drift) : 0" format="%.0f"></t-out>% of it
        after you pulled. That's why jumpers leave the plane upwind of where they want
        to land.</p>
    </t-step>
  </t-story>
  <t-let name="now" expr="jump(step, h0, pose, pull, wind)"></t-let>
  <t-let name="before" expr="step > 1 ? jump(step - 1, h0, pose, pull, wind) : null"></t-let>
  <p class="jump-caption"><t-out expr="['Only gravity.', 'With air, and dashed, without it.', 'With the parachute, and dashed, without it.', 'With wind, and dashed, without it.'][step - 1]"></t-out></p>
  <div class="jump-charts">
    <t-obsplot>
      <script type="text/plain">
      {
        height: 260,
        marginLeft: 48,
        x: { domain: [0, 1.05 * Math.max(now.time, before?.time ?? 0)], label: "time (s)", grid: true },
        y: { domain: [0, h0], label: "altitude (m)" },
        marks: [
          step >= 3 ? Plot.ruleY([pull], { strokeOpacity: 0.3, strokeDasharray: "2 3" }) : null,
          before ? Plot.line(before.rows, { x: "t", y: "h", stroke: "currentColor", strokeOpacity: 0.45, strokeDasharray: "3 3", className: "jump-before" }) : null,
          Plot.line(now.rows, { x: "t", y: "h", stroke: "var(--tangle-accent)", strokeWidth: 2, className: "jump-now" }),
        ],
      }
      </script>
    </t-obsplot>
    <t-obsplot>
      <script type="text/plain">
      {
        height: 260,
        marginLeft: 48,
        x: { domain: [0, 1.05 * Math.max(now.top, before?.top ?? 0)], label: "speed (m/s)", grid: true },
        y: { domain: [0, h0], label: "altitude (m)" },
        marks: [
          step >= 3 ? Plot.ruleY([pull], { strokeOpacity: 0.3, strokeDasharray: "2 3" }) : null,
          before ? Plot.line(before.rows, { x: "speed", y: "h", stroke: "currentColor", strokeOpacity: 0.45, strokeDasharray: "3 3", className: "jump-before" }) : null,
          Plot.line(now.rows, { x: "speed", y: "h", stroke: "var(--tangle-accent)", strokeWidth: 2, className: "jump-now" }),
        ],
      }
      </script>
    </t-obsplot>
  </div>
</t-scope>

<style>
  .jump-caption {
    margin: 1rem 0 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: 0.9rem;
  }
  .jump-charts {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
    gap: 0 1.5rem;
  }
  /* Right after a step change, the dashed path shows up behind the blue one as it moves. */
  .jump.is-stepping .jump-before path {
    animation: jump-wake 500ms 350ms ease-in both;
  }
  @keyframes jump-wake {
    from { stroke-opacity: 0; }
  }
  @media (prefers-reduced-motion: reduce) {
    .jump.is-stepping .jump-before path { animation: none; }
  }
</style>

<script type="module" data-show-source>
  import { registerFunction } from "../tangle.js";

  // A skydiver, with as much physics as the story has reached:
  // 1 gravity only, 2 air, 3 the parachute, 4 wind.
  registerFunction("jump", (stage, h0, pose, pull, wind) => {
    const g = 9.81, m = 90, dt = 0.01;
    const body = Number(pose); // drag coefficient × area, in m²
    const canopy = 48, opening = 4; // a round canopy, and the seconds it takes to fill
    const w = stage >= 4 ? wind : 0;
    let t = 0, h = h0, x = 0, vx = 0, vz = 0, pulled = null, freefallDrift = null, peak = 0;
    const rows = [{ t, h, x, speed: 0 }];
    let sample = 0.25;
    while (h > 0) {
      let area = stage >= 2 ? body : 0;
      if (stage >= 3 && h <= pull) {
        pulled ??= t;
        freefallDrift ??= x;
        area = body + (canopy - body) * Math.min(1, (t - pulled) / opening);
      }
      // Drag pushes against the motion through the air, and the air moves with the
      // wind. The air thins out with height.
      const rho = 1.225 * Math.exp(-h / 8500);
      const rx = vx - w, rz = vz;
      const k = (0.5 * rho * area * Math.hypot(rx, rz)) / m;
      const ax = -k * rx, az = -g - k * rz;
      peak = Math.max(peak, Math.hypot(ax, az + g) / g); // what you feel, in g
      vx += ax * dt;
      vz += az * dt;
      x += vx * dt;
      h += vz * dt;
      t += dt;
      if (t >= sample || h <= 0) {
        rows.push({ t, h: Math.max(h, 0), x, speed: Math.hypot(vx, vz) });
        // Closer samples while the canopy opens, where the speed drops fast.
        sample += pulled !== null && t - pulled < opening ? 0.05 : 0.25;
      }
    }
    return {
      rows,
      time: t,
      landing: Math.hypot(vx, vz),
      top: Math.max(...rows.map((d) => d.speed)),
      peak,
      drift: x,
      freefallDrift: freefallDrift ?? x,
    };
  });

  // When the story moves, each chart's blue path moves from the shape it had to the
  // new step's shape. The story fires "step" before the charts redraw, so the old
  // path is still there to measure.
  const example = document.querySelector(".jump");
  const points = (path, n = 160) => {
    const length = path.getTotalLength();
    return Array.from({ length: n + 1 }, (_, i) => path.getPointAtLength((length * i) / n));
  };
  const move = (path, from, to, ms = 700) => {
    const d = path.getAttribute("d");
    const start = performance.now();
    const frame = (now) => {
      if (!path.isConnected || path.getAttribute("d") !== shape) return; // redrawn: let it be
      const u = Math.min(1, (now - start) / ms);
      const e = u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2; // ease in and out
      if (u === 1) return path.setAttribute("d", d);
      shape = "M" + from.map((p, i) => `${p.x + (to[i].x - p.x) * e},${p.y + (to[i].y - p.y) * e}`).join("L");
      path.setAttribute("d", shape);
      requestAnimationFrame(frame);
    };
    let shape = d;
    frame(start);
  };
  example.querySelector("t-story").addEventListener("step", () => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const chart of example.querySelectorAll("t-obsplot")) {
      const old = chart.querySelector(".jump-now path");
      if (!old) continue;
      const from = points(old);
      // The chart redraws in a microtask, so by the next frame the new path is there.
      requestAnimationFrame(() => {
        const path = chart.querySelector(".jump-now path");
        if (path && path !== old) move(path, from, points(path));
      });
    }
  });
</script>

`name="step"` puts the step the reader is on in a page variable called `step`, counting from
1. The simulation reads it to decide how much physics to include, and both charts, altitude
over time and speed by altitude, draw this step's fall next to the one before it. Setting
`step` from code moves the story too.

## Writing one

A `<t-story>` holds `<t-step>` elements. A step's `<header>` is its box, and everything else
in the step is its story: paragraphs, formulas, charts, anything. A `<small>` in the header
shows as a quieter second line.

```html
<t-story name="step">
  <t-step>
    <header><strong>Free fall</strong><small>only gravity</small></header>
    <p>You jump from <t-num name="h0" min="1000" max="6000" step="100">4000</t-num> m…</p>
  </t-step>
  <t-step arrow="add the air">
    <header><strong>Air</strong><small>drag grows with speed²</small></header>
    <p>The air pushes back, harder the faster you go…</p>
  </t-step>
</t-story>
<t-out expr="step"></t-out>
```

The live elements in a story belong to the page, or to the nearest `<t-scope>`, like any
other, and they keep working while their step is hidden. The air from the second step still
slows the fall in the fourth.

Each change fires a `step` event on the `<t-story>`, before anything redraws. The script
above uses it to measure each chart's blue path while it still has the old step's shape, and
then to move the new path over from there.

Right after the step changes, the story's `<t-scope>` (or, outside one, the page) also has the
class `is-stepping` for a second, so CSS can animate what a new step draws, and not every
redraw while the reader drags. A move of exactly one step also adds `is-stepping-forward` or
`is-stepping-back`. Above, the dashed path of the step before fades in behind the moving one:

```css
/* className: "jump-before" on the dashed Plot.line */
.jump.is-stepping .jump-before path {
  animation: jump-wake 500ms 350ms ease-in both;
}
@keyframes jump-wake {
  from { stroke-opacity: 0; }
}
```

## Layouts {#layouts}

`layout="side"`, the default, puts the boxes in a column with the story to their right, and
labels each arrow with its step's `arrow`. When the story is narrower than about 34rem, it
switches to the compact layout. `layout="top"` always uses the compact layout: a row of boxes
with the story below, and no arrow labels.

<t-scope class="example" data-show-source>
  <t-story layout="top">
    <t-step>
      <header><strong>Light</strong></header>
      <p>Sunlight is a mix of every color. White light going into a raindrop is all the
        colors at once, traveling together.</p>
    </t-step>
    <t-step>
      <header><strong>Refraction</strong></header>
      <p>At the surface of the drop the light bends, and red bends a little less than violet,
        so the colors start to fan out.</p>
    </t-step>
    <t-step>
      <header><strong>Reflection</strong></header>
      <p>At the back of the drop the light reflects, and it bends again on the way out. The
        colors come back out at slightly different angles to the sunlight that went in:
        about 42° for red and about 40° for violet.</p>
    </t-step>
    <t-step>
      <header><strong>The bow</strong></header>
      <p>You see red from the drops 42° away from the point opposite the sun, and violet from
        drops a little closer in. Every drop on that circle sends you the same color, so the
        colors make rings.</p>
    </t-step>
  </t-story>
</t-scope>

The story panel is as tall as the longest story, in both layouts, so the buttons don't move
as the reader steps through, and nothing below the story jumps.

## Attributes

| Attribute | On | Default | Description |
|---|---|---|---|
| `name` | `<t-story>` | | Puts the active step, counting from 1, in a page variable of this name. Setting the variable shows that step. |
| `layout` | `<t-story>` | `side` | `side` or `top`. See [Layouts](#layouts). |
| `start` | `<t-story>` | `1` | The step that's active when the page loads, counting from 1. |
| `arrow` | `<t-step>` | | A label on the arrow that leads into this step. Shown in the side layout. |
| `label` | `<t-step>` | the step's number | The text of the box, for a step without a `<header>`. |

## Behavior

- **Clicking a box** shows its story, and so do ‹ and › on the bar above the story, next to
  the step's title. The arrow keys step through the story while a box or a button has focus. They're left alone inside the story, so a
  `<t-num>` there still changes its number.
- **The active box** gets the accent color, and so does the arrow into it. The steps after it
  are quieter until the pointer is on them.
- **The story panel is as tall as the longest story**, so changing steps doesn't move
  anything below. It never shrinks back, either: if dragging a number in the longest story
  wraps a word onto a new line, the page moves down once and then stays. Keep the stories
  about the same length, or the short ones get a lot of empty space underneath.
- **Hidden stories stay on the page.** Only the active one is visible, but the others are
  still laid out and their elements keep updating, so a chart in step 4 is ready when the
  reader gets there.
- **Without JavaScript**, the steps show one after another, as ordinary content.

## From JavaScript {#javascript}

`el.step` is the active step, counting from 1. Setting it shows that step. Each change fires
a `step` event, with the new step in `event.detail.step`. It fires before the elements that
read the step's variable redraw, so a script can still measure how they looked.

## Styling {#styling}

The pieces are plain elements in the light DOM: `.tangle-story-box`, `.tangle-story-arrow`,
`.tangle-story-arrow-label`, `.tangle-story-bar`, `.tangle-story-title` and
`.tangle-story-count`. The active box and
arrow have the class `is-active`, and the boxes after it `is-after`. The look comes from
custom properties on `t-story`: `--tangle-story-rule` (the box borders), `--tangle-story-edge`
(the arrows), `--tangle-story-note` (the quieter text) and `--tangle-story-fade` (the
cross-fade between stories).
