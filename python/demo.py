# /// script
# requires-python = ">=3.15"
# dependencies = [
#     "altair==6.4.0",
#     "marimo>=0.26.1",
#     "numpy==2.5.5",
#     "vangle",
# ]
#
# [tool.uv.sources]
# vangle = { path = ".", editable = true }
# ///

import marimo

__generated_with = "0.26.1"
app = marimo.App(width="medium")


@app.cell
def _():
    import marimo as mo
    import numpy as np
    import altair as alt
    from vangle import VangleWidget

    def line(html):
        """One line that never wraps, so a changing readout can't move what's below it."""
        return mo.Html(
            '<div style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;'
            f' font-variant-numeric: tabular-nums">{html}</div>'
        )

    return VangleWidget, alt, line, mo, np


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    # vangle in a notebook

    `VangleWidget` renders vangle Markdown as a widget. In the Markdown, `name="w"` puts an element's
    value in a page variable `w`, which other elements on the page read. Listing it in `expose` also
    makes it a trait, so the notebook can read it and set it:

    ```python
    page = mo.ui.anywidget(VangleWidget('<t-num name="w">4</t-num> m', expose=["w"]))
    page.w        # 4, and cells that read it rerun as the reader drags
    page.w = 10   # moves the number on the page
    ```

    An exposed variable is `None` until the page reports it, so cells that read one start with
    `mo.stop(page.w is None)`.
    """)


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ## What updates when

    The page updates itself on every change, in the browser. Python hears about it at most once
    every `throttle_ms` milliseconds (a trait of the widget, 50 by default), and only then do the
    cells that read the widget rerun. If Python is still busy, it reruns less often still.

    Below, the page counts its own updates and a page script logs when they happen. Python logs
    when its cell reran. The chart shows both over the last five seconds, and the slider sets
    `throttle_ms` from Python.
    """)


@app.cell
def _(VangleWidget, mo):
    _page = VangleWidget(
        """
    <t-num name="n" min="0" max="1000" pixels-per-step="1">500</t-num>, and the page has updated
    <t-out expr="page_count" format="%d"></t-out> times.

    <script>
      // When the page sees n change: the time in ms, for the last 5 s, and a count.
      let count = 0;
      const log = [];
      scope.effect((s) => {
        s.get("n");
        const now = Date.now();
        log.push(now);
        while (log[0] < now - 5000) log.shift();
        s.set("page_count", ++count);
        s.set("page_log", log.slice());
        s.set("stamp", now);
      });
    </script>
    """,
        expose=["n", "page_count", "page_log", "stamp"],
    )
    clock = mo.ui.anywidget(_page)
    # on_change sets the trait directly, so no cell has to read both the slider and the widget.
    throttle = mo.ui.slider(
        0, 500, step=10, value=50, label="throttle_ms", show_value=True,
        on_change=lambda v: setattr(_page, "throttle_ms", v),
    )
    mo.vstack([throttle, clock])
    return (clock,)


@app.cell
def _():
    # The page's time stamps of the values Python got, one per rerun, and a count.
    python_seen = {"runs": 0, "log": []}
    return (python_seen,)


@app.cell
def _(alt, clock, line, mo, np, python_seen):
    mo.stop(clock.stamp is None)
    python_seen["runs"] += 1
    _now = clock.stamp
    python_seen["log"] = [t for t in python_seen["log"] + [_now] if t > _now - 5000]

    _rows = [dict(t=(t - _now) / 1000, who="page") for t in clock.page_log]
    _rows += [dict(t=(t - _now) / 1000, who="Python") for t in python_seen["log"]]
    _chart = (
        alt.Chart(alt.Data(values=_rows))
        .mark_tick(thickness=2, size=22, color="#246bce")
        .encode(
            x=alt.X("t:Q", title="seconds ago", scale=alt.Scale(domain=[-5, 0], nice=False)),
            y=alt.Y("who:N", title=None, sort=["page", "Python"]),
        )
        .properties(width=560, height=90)
    )
    _gaps = np.diff(python_seen["log"])
    _gap = f"{np.median(_gaps):.0f} ms" if len(_gaps) else "n/a"
    mo.vstack([
        line(f"In the last 5 s the page updated <b>{len(clock.page_log)}</b> times, and Python reran "
             f"<b>{len(python_seen['log'])}</b> times (<b>{python_seen['runs']}</b> in all)."),
        line(f"Python reran every <b>{_gap}</b> or so (the median gap)."),
        _chart,
    ])


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ## A glide: the page and Python, side by side

    Click anywhere on the slider's track. The thumb glides there over a second and a half, and
    `angle` passes through every value on the way. Both charts draw the same arc: a ball thrown at
    20 m/s, without air. The first is a `<t-obsplot>` in the page, which redraws on every frame of
    the glide. The second is Altair, drawn by Python, which hears the angle at most every
    `throttle_ms`.

    Each page has its own `throttle_ms`, and the slider below sets this page's, not the clock's. At
    500, Python hears the angle three or four times in a glide, and its arc jumps. At 0, it hears
    every value it can, and since one arc is quick to send and draw, it keeps up.
    """)


@app.cell
def _(VangleWidget, mo):
    _glide_page = VangleWidget(
        """
    <p style="display: flex; align-items: center; gap: 0.6em">Launch angle
      <t-slider name="angle" value="20" min="5" max="85" duration="1500" smooth></t-slider>
      <t-num name="angle" format="%d°"></t-num></p>

    <t-let name="rad" expr="angle * Math.PI / 180"></t-let>
    <t-let name="flight" expr="2 * 20 * Math.sin(rad) / 9.81"></t-let>

    <t-obsplot>
      <script type="text/plain">
      {
        width: 560,
        height: 220,
        x: { domain: [0, 42], label: "distance (m)" },
        y: { domain: [0, 21], label: "height (m)" },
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

    <script>
      // Counts the values of angle the page drew: one per frame while it glides.
      let frames = 0;
      scope.effect((s) => {
        s.get("angle");
        s.set("frames", ++frames);
      });
    </script>
    """,
        expose=["angle", "frames"],
    )
    glide = mo.ui.anywidget(_glide_page)
    # A global name, so marimo keeps the slider alive and calls on_change.
    glide_throttle = mo.ui.slider(
        0, 500, step=10, value=50, label="throttle_ms", show_value=True,
        on_change=lambda v: setattr(_glide_page, "throttle_ms", v),
    )
    mo.vstack([glide_throttle, glide])
    return (glide,)


@app.cell
def _():
    # How many times the cell below has drawn its chart.
    glide_seen = {"runs": 0}
    return (glide_seen,)


@app.cell
def _(alt, glide, glide_seen, line, mo, np):
    mo.stop(glide.angle is None)
    glide_seen["runs"] += 1
    _th = np.radians(glide.angle)
    _t = np.linspace(0, 2 * 20 * np.sin(_th) / 9.81, 101)
    _rows = [dict(x=x, y=y) for x, y in zip(20 * np.cos(_th) * _t, 20 * np.sin(_th) * _t - 9.81 * _t**2 / 2)]
    _chart = (
        alt.Chart(alt.Data(values=_rows))
        .mark_line(strokeWidth=2, color="#246bce")
        .encode(
            x=alt.X("x:Q", title="distance (m)", scale=alt.Scale(domain=[0, 42], nice=False)),
            y=alt.Y("y:Q", title="height (m)", scale=alt.Scale(domain=[0, 21], nice=False)),
        )
        .properties(width=560, height=220)
    )
    mo.vstack([
        line(f"The page has drawn the arc <b>{glide.frames}</b> times, and Python "
             f"<b>{glide_seen['runs']}</b> times. Python's is at <b>{glide.angle:.0f}°</b>."),
        _chart,
    ])


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ## Python reads the page, and sets it

    The page has three inputs and one `<t-let>`, a value it computes itself: how far the ball would
    go in a vacuum. Python reads all four, adds air drag, and draws both paths. It also tries every
    angle, and its button sets the page's angle to the best one.
    """)


@app.cell
def _(VangleWidget, mo):
    throw = mo.ui.anywidget(
        VangleWidget(
            """
    Throw a <t-choice name="ball" options="golf ball, baseball, ping-pong ball, shot put">golf ball</t-choice>
    at <t-num name="v" min="5" max="80" format="%d m/s">40</t-num>, launched
    <t-num name="theta" min="1" max="89" format="%d°">45</t-num> above the ground.
    In a vacuum it would land <t-out expr="vacuum" format="%d m"></t-out> away.

    <t-let name="vacuum" expr="v * v * Math.sin(2 * theta * Math.PI / 180) / 9.81"></t-let>
    """,
            expose=["ball", "v", "theta", "vacuum"],
        )
    )
    throw
    return (throw,)


@app.cell
def _(np):
    import functools

    # Quadratic air drag: a = -g ŷ - c |v| v, with c = ρ Cd A / 2m.
    # Masses, diameters and drag coefficients are typical values for each ball.
    RHO, G = 1.2, 9.81
    BALLS = {
        "golf ball": dict(m=0.0459, d=0.0427, cd=0.25),
        "baseball": dict(m=0.145, d=0.074, cd=0.35),
        "ping-pong ball": dict(m=0.0027, d=0.040, cd=0.50),
        "shot put": dict(m=7.26, d=0.120, cd=0.47),
    }

    def drag_constant(ball):
        b = BALLS[ball]
        return RHO * b["cd"] * np.pi * (b["d"] / 2) ** 2 / (2 * b["m"])

    def fly(v0, degrees, c, dt=0.01, keep_path=False):
        """Integrate every launch angle in `degrees` at once (RK4); returns ranges and, optionally, the first path."""
        th = np.radians(np.atleast_1d(degrees).astype(float))
        s = np.stack([np.zeros_like(th), np.zeros_like(th), v0 * np.cos(th), v0 * np.sin(th)])
        landed = np.full(th.shape, np.nan)
        path = [s[:2, 0].copy()]

        def deriv(s):
            speed = np.hypot(s[2], s[3])
            return np.stack([s[2], s[3], -c * speed * s[2], -G - c * speed * s[3]])

        for _ in range(int(60 / dt)):
            k1 = deriv(s)
            k2 = deriv(s + dt / 2 * k1)
            k3 = deriv(s + dt / 2 * k2)
            k4 = deriv(s + dt * k3)
            nxt = s + dt / 6 * (k1 + 2 * k2 + 2 * k3 + k4)
            down = np.isnan(landed) & (nxt[1] < 0)
            # Interpolate where the step crosses the ground.
            f = s[1, down] / (s[1, down] - nxt[1, down])
            landed[down] = s[0, down] + f * (nxt[0, down] - s[0, down])
            s = nxt
            if keep_path:
                path.append(s[:2, 0].copy())
            if not np.isnan(landed).any():
                break
        return landed, np.array(path)

    @functools.cache
    def view(ball, v_max=80):
        """Fixed axes for a ball: room for its longest throw and its highest, at the top speed."""
        c = drag_constant(ball)
        longest = np.nanmax(fly(v_max, np.arange(1, 90), c)[0])
        highest = fly(v_max, 89, c, keep_path=True)[1][:, 1].max()
        return longest * 1.05, highest * 1.05

    return G, drag_constant, fly, view


@app.cell
def _(G, alt, drag_constant, fly, line, mo, np, throw, view):
    mo.stop(throw.vacuum is None)
    drag = drag_constant(throw.ball)
    _range, _path = fly(throw.v, throw.theta, drag, keep_path=True)
    _path = _path[_path[:, 1] >= 0]
    _th = np.radians(throw.theta)
    _t = np.linspace(0, 2 * throw.v * np.sin(_th) / G, 200)
    _vacuum = np.stack([throw.v * np.cos(_th) * _t, throw.v * np.sin(_th) * _t - G * _t**2 / 2], axis=1)

    _rows = [dict(x=x, y=y, air="with air") for x, y in _path]
    _rows += [dict(x=x, y=y, air="in a vacuum") for x, y in _vacuum]
    # Fixed per ball, so dragging the angle or speed moves the path, not the axes.
    _xmax, _ymax = view(throw.ball)
    _air = ["with air", "in a vacuum"]

    _chart = (
        alt.Chart(alt.Data(values=_rows))
        .mark_line(strokeWidth=2, clip=True)
        .encode(
            x=alt.X("x:Q", title="distance (m)", scale=alt.Scale(domain=[0, _xmax], nice=False)),
            y=alt.Y("y:Q", title="height (m)", scale=alt.Scale(domain=[0, _ymax], nice=False)),
            color=alt.Color("air:N", scale=alt.Scale(domain=_air, range=["#246bce", "#9a948b"]),
                            legend=alt.Legend(title=None, orient="top-right")),
            strokeDash=alt.StrokeDash("air:N", scale=alt.Scale(domain=_air, range=[[1, 0], [5, 4]]), legend=None),
            tooltip=[alt.Tooltip("x:Q", format=".1f", title="distance (m)"),
                     alt.Tooltip("y:Q", format=".1f", title="height (m)")],
        )
        .properties(width=560, height=240)
    )
    _lost = 1 - _range[0] / throw.vacuum if throw.vacuum else 0
    mo.vstack([
        line(f"With air it lands <b>{_range[0]:.0f} m</b> away, {_lost:.0%} short of the page's "
             f"{throw.vacuum:.0f} m in a vacuum."),
        _chart,
    ])
    return (drag,)


@app.cell
def _(drag, fly, line, mo, np, throw):
    _angles = np.arange(1, 90)
    _best = int(_angles[np.nanargmax(fly(throw.v, _angles, drag)[0])])

    def _use_best(_):
        throw.theta = _best

    # A global name, not just a spot in the vstack: marimo holds UI elements weakly, and
    # ignores clicks on one that nothing else keeps alive.
    best_button = mo.ui.button(label=f"Throw it at {_best}°", on_click=_use_best)
    mo.vstack([
        line(f"With air, the angle that goes furthest is <b>{_best}°</b>, not 45°."),
        best_button,
    ])


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ## Formulas, and an array built by a script

    A `<t-formula-dag>` predicts how a spring swings, from its mass, stiffness and damping. A `<script>` in the page records the motion by stepping Newton's law instead, and
    stores it as an array of 1,001 positions. Python gets the array and measures it like lab data,
    to check the formulas.

    Both charts draw those 1,001 positions. The first is a `<t-obsplot>` in the page, with the decay
    the formulas predict, and it redraws as you drag. The second is Altair, with the decay Python
    measured. Before it changes, the whole array has to reach Python, two cells rerun and Altair
    draws about 1,200 points. The slider sets this page's `throttle_ms`: compare the two charts at 0
    and at 500.

    In a widget, a page script gets two names: `scope`, the page's variables (`scope.get`,
    `scope.set`, `scope.define`), and `root`, the element that holds the page. It can't `import`.
    """)


@app.cell
def _(VangleWidget, mo):
    _spring_page = VangleWidget(
        r"""
    A <t-num name="m" min="0.2" max="2" step="0.1" format="%.1f kg">0.5</t-num> mass hangs on a spring
    of stiffness <t-num name="k" min="5" max="50" format="%d N/m">20</t-num>, with damping
    <t-num name="c" min="0.05" max="1.5" step="0.05" format="%.2f N·s/m">0.3</t-num>. Pull it down
    <t-num name="x0" min="1" max="20" format="%d cm">10</t-num> and let go.

    <t-formula-dag>
      <script type="text/plain">
      {
        formulas: {
          w0: { tex: String.raw`\omega_0 = \sqrt{\frac{\tangle[k]{k}}{\tangle[m]{m}}}`, value: "Math.sqrt(k / m)", label: "natural frequency (rad/s)", format: "%.2f" },
          zeta: { tex: String.raw`\zeta = \frac{\tangle[c]{c}}{2\sqrt{\tangle[k]{k}\,\tangle[m]{m}}}`, value: "c / (2 * Math.sqrt(k * m))", label: "damping ratio", format: "%.3f" },
          sigma: { tex: String.raw`\sigma = \use{zeta}\,\use{w0}`, value: "zeta * w0", label: "decay rate (1/s)", format: "%.3f" },
          wd: { tex: String.raw`\omega_d = \use{w0}\sqrt{1 - \use{zeta}^2}`, value: "w0 * Math.sqrt(1 - zeta ** 2)", label: "damped frequency (rad/s)", format: "%.2f" },
          Q: { tex: String.raw`Q = \frac{1}{2\use{zeta}}`, value: "1 / (2 * zeta)", label: "quality factor", format: "%.1f" },
          T: { tex: String.raw`T = \frac{2\pi}{\use{wd}}`, value: "2 * Math.PI / wd", label: "period (s)", format: "%.3f" },
          tau: { tex: String.raw`\tau = \frac{1}{\use{sigma}}`, value: "1 / sigma", label: "time to shrink to 37% (s)", format: "%.2f" },
        },
      }
      </script>
    </t-formula-dag>

    <t-obsplot>
      <script type="text/plain">
      {
        width: 560,
        height: 220,
        x: { domain: [0, 10], label: "time (s)" },
        y: { domain: [-20, 20], label: "position (cm)" },
        marks: [
          // The decay the formulas predict, above and below: x0·exp(-σt).
          ...[1, -1].map((side) => Plot.line(d3.range(0, 10.001, 0.1), {
            x: (t) => t,
            y: (t) => side * x0 * Math.exp(-sigma * t),
            stroke: "#9a948b",
            strokeDasharray: "5,4",
            strokeWidth: 2
          })),
          Plot.line(samples, { x: (d, i) => i / 100, y: (d) => d, stroke: "var(--tangle-accent)", strokeWidth: 2 })
        ]
      }
      </script>
    </t-obsplot>

    <script>
      // A recording of the mass's position in cm, 100 samples a second for 10 s.
      // It steps Newton's law, m x'' = -k x - c x', rather than using the formulas.
      scope.define("samples", (s) => {
        const [m, k, c, x0] = ["m", "k", "c", "x0"].map((name) => s.get(name));
        const dt = 0.0005, every = 20, xs = [];
        let x = x0, v = 0;
        for (let i = 0; i <= 10 / dt; i++) {
          if (i % every === 0) xs.push(Math.round(x * 1e4) / 1e4);
          v += ((-k * x - c * v) / m) * dt; // semi-implicit Euler
          x += v * dt;
        }
        return xs;
      });
    </script>
    """,
        expose=["m", "k", "c", "x0", "T", "sigma", "zeta", "samples"],
    )
    spring = mo.ui.anywidget(_spring_page)
    # A global name, so marimo keeps the slider alive and calls on_change.
    spring_throttle = mo.ui.slider(
        0, 500, step=10, value=50, label="throttle_ms", show_value=True,
        on_change=lambda v: setattr(_spring_page, "throttle_ms", v),
    )
    mo.vstack([spring_throttle, spring])
    return (spring,)


@app.cell
def _(mo, np, spring):
    mo.stop(spring.samples is None or spring.T is None or None in spring.samples)
    spring_x = np.array(spring.samples, dtype=float)
    spring_t = np.arange(len(spring_x)) / 100

    # Period: twice the mean gap between zero crossings (interpolated). A sample
    # of exactly 0 counts as below, so it can't make one crossing look like two.
    _i = np.where((spring_x[:-1] > 0) != (spring_x[1:] > 0))[0]
    _crossings = spring_t[_i] - spring_x[_i] * (spring_t[_i + 1] - spring_t[_i]) / (spring_x[_i + 1] - spring_x[_i])
    T_measured = 2 * np.mean(np.diff(_crossings)) if len(_crossings) > 1 else np.nan

    # Decay: the peaks and troughs fall as x0·exp(-σt). Fit log|x| there against t for σ.
    _a = np.abs(spring_x)
    _peaks = np.r_[0, np.where((_a[1:-1] > _a[:-2]) & (_a[1:-1] >= _a[2:]))[0] + 1]
    _peaks = _peaks[_a[_peaks] > 0.005]
    decay_rate = -np.polyfit(spring_t[_peaks], np.log(_a[_peaks]), 1)[0] if len(_peaks) > 1 else np.nan

    # ζ = σ / ω0, with ω0² = ωd² + σ². A fit of no decay can come out at -0.0.
    _wd = 2 * np.pi / T_measured
    zeta_measured = max(decay_rate / np.hypot(_wd, decay_rate), 0.0)
    return T_measured, decay_rate, spring_t, spring_x, zeta_measured


@app.cell
def _(
    T_measured,
    alt,
    decay_rate,
    line,
    mo,
    np,
    spring,
    spring_t,
    spring_x,
    zeta_measured,
):
    _rows = [dict(t=a, x=b, kind="position") for a, b in zip(spring_t, spring_x)]
    if np.isfinite(decay_rate):
        _env = spring.x0 * np.exp(-decay_rate * spring_t[::10])
        _rows += [dict(t=a, x=b, kind="fitted decay") for a, b in zip(spring_t[::10], _env)]
        _rows += [dict(t=a, x=-b, kind="fitted decay (below)") for a, b in zip(spring_t[::10], _env)]
    _kinds = ["position", "fitted decay", "fitted decay (below)"]

    _chart = (
        alt.Chart(alt.Data(values=_rows))
        .mark_line(strokeWidth=2)
        .encode(
            x=alt.X("t:Q", title="time (s)", scale=alt.Scale(domain=[0, 10], nice=False)),
            y=alt.Y("x:Q", title="position (cm)", scale=alt.Scale(domain=[-20, 20], nice=False)),
            color=alt.Color("kind:N", scale=alt.Scale(domain=_kinds, range=["#246bce", "#9a948b", "#9a948b"]), legend=None),
            strokeDash=alt.StrokeDash("kind:N", scale=alt.Scale(domain=_kinds, range=[[1, 0], [5, 4], [5, 4]]), legend=None),
            detail="kind:N",
            tooltip=[alt.Tooltip("t:Q", format=".2f", title="time (s)"),
                     alt.Tooltip("x:Q", format=".2f", title="position (cm)")],
        )
        .properties(width=560, height=220)
    )

    mo.vstack([
        line(f"Python got <b>{len(spring_x):,}</b> samples from the page's script, and measured them:"),
        line(f"period <b>{T_measured:.3f} s</b> (the formula says {spring.T:.3f} s)"),
        line(f"decay rate <b>{decay_rate:.3f}/s</b> (the formula says {spring.sigma:.3f}/s)"),
        line(f"damping ratio <b>{zeta_measured:.3f}</b> (the formula says {spring.zeta:.3f})"),
        _chart,
    ])


if __name__ == "__main__":
    app.run()
