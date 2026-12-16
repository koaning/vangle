<section class="hero">
<h1>Drag a number.<br> The page follows.</h1>
<p class="hero-live">Throw a ball at <t-num name="v" min="1" max="35">30</t-num> m/s, <t-num name="angle" min="0" max="60">50</t-num>° up, and without air it lands <t-out class="range" expr="v ** 2 * Math.sin(angle * Math.PI / 90) / 9.81" format="%.1f">90.3</t-out> m away.</p>
<svg class="throw" viewBox="0 0 640 280" role="img" aria-label="The ball's path through the air, from where it's thrown to where it lands"><g class="ticks"></g><line class="ground" x1="20" x2="620" y1="250" y2="250"></line><path class="path"></path><g class="apex"><line></line><text></text></g><circle class="landing" r="5"></circle><circle class="ball" r="7" cx="20" cy="250"></circle></svg>
<div class="buttons"><a class="button primary" href="docs/getting-started.html">Get started</a> <a class="button" href="docs/index.html#gallery">Browse the gallery</a></div>
</section>

<script type="module">
  import { scopeOf } from "./tangle.js";

  // The hero's chart: the ball's path for the speed and angle in the sentence above it. Both
  // axes use the same scale, so 45° looks like 45°, and they're fixed, so nothing resizes:
  // 125 m across and 47 m up fit the farthest throw (35 m/s at 45°) and the highest (at 60°).
  const svg = document.querySelector(".hero .throw");
  const g = 9.81;
  const scale = 600 / 125; // pixels per metre
  const X = (x) => 20 + x * scale;
  const Y = (y) => 250 - y * scale;
  svg.querySelector(".ticks").innerHTML = [0, 25, 50, 75, 100, 125]
    .map((m) => `<line x1="${X(m)}" x2="${X(m)}" y1="250" y2="256"/><text x="${X(m)}" y="272">${m} m</text>`)
    .join("");

  const [path, landing, apexLine, apexText] = [".path", ".landing", ".apex line", ".apex text"].map((s) => svg.querySelector(s));
  scopeOf(svg).effect((s) => {
    const v = s.get("v");
    const a = (s.get("angle") * Math.PI) / 180;
    const [vx, vy] = [v * Math.cos(a), v * Math.sin(a)];
    const flight = (2 * vy) / g;
    const points = Array.from({ length: 81 }, (_, i) => {
      const t = (flight * i) / 80;
      return `${X(vx * t).toFixed(1)},${Y(vy * t - (g * t * t) / 2).toFixed(1)}`;
    });
    path.setAttribute("d", `M${points.join("L")}`);
    landing.setAttribute("cx", X(vx * flight));
    landing.setAttribute("cy", 250);
    // The highest point, with a dashed drop to the ground and its height.
    const [top, peak] = [vx * (flight / 2), (vy * vy) / (2 * g)];
    apexLine.setAttribute("x1", X(top));
    apexLine.setAttribute("x2", X(top));
    apexLine.setAttribute("y1", Y(peak));
    apexLine.setAttribute("y2", 250);
    apexText.setAttribute("x", X(top));
    apexText.setAttribute("y", Y(peak) - 10);
    apexText.textContent = `${peak.toFixed(1)} m high`;
  });
</script>

<section class="pitch">

**vangle turns a static HTML page into a reactive document.** Readers drag the numbers in the text
or inside a formula, and everything that depends on them updates as they drag.

It's a modern take on Bret Victor's [Tangle](https://worrydream.com/Tangle/). You write the page
with a handful of HTML elements. There's no `update()` function to write, no build step and no
dependencies.

</section>

<section class="steps">

## How it works

<ol>
<li><h3>Declare a number</h3><p>A draggable 20 in the text. <code>name</code> puts its value in the variable <code>v</code>.</p><pre><code class="language-html">&lt;t-num name="v"&gt;20&lt;/t-num&gt;</code></pre></li>
<li><h3>Compute from it</h3><p>A formula in plain JavaScript. It runs again whenever <code>v</code> changes.</p><pre><code class="language-html">&lt;t-let name="range"
  expr="v ** 2 / 9.81"&gt;&lt;/t-let&gt;</code></pre></li>
<li><h3>Show it</h3><p>The live value, right in the sentence, formatted the way you like.</p><pre><code class="language-html">&lt;t-out expr="range"
  format="%.1f"&gt;&lt;/t-out&gt;</code></pre></li>
</ol>

Declare them in any order. Without JavaScript, every element shows its fallback text, so the page
still reads in a feed.

</section>

<section class="showcase">

## Formulas and drawings, wired together

A 2×2 matrix moves every point of the plane, and its two columns say where the arrows
<span class="i-hat">î</span> and <span class="j-hat">ĵ</span> end up. Drag a number in the
matrix, or an arrow's tip: both set the same four variables. See
[Matrix transformations](docs/gallery-matrix.md) for how it's built.

<div class="example matrix-demo" data-show-source>
  <t-scope id="matrix">
    <t-var name="a" value="1" min="-2" max="2" step="0.1" color="#246bce #75a7ff"></t-var>
    <t-var name="c" value="0.5" min="-2" max="2" step="0.1" color="#246bce #75a7ff"></t-var>
    <t-var name="b" value="-0.5" min="-2" max="2" step="0.1" color="#b45b1b #ffad66"></t-var>
    <t-var name="d" value="1" min="-2" max="2" step="0.1" color="#b45b1b #ffad66"></t-var>
    <t-let name="det" expr="a * d - b * c"></t-let>
    <t-math display>
      \begin{pmatrix} \tangle{a} &amp; \tangle{b} \\ \tangle{c} &amp; \tangle{d} \end{pmatrix}
      \qquad \det = \val[%.2f]{det} \qquad \text{area} = \val[%.2f]{Math.abs(det)}
    </t-math>
    <div class="presets">
      <button type="button" data-matrix="1 0 0 1">Identity</button>
      <button type="button" data-matrix="0 -1 1 0">Rotate 90°</button>
      <button type="button" data-matrix="1 1 0 1">Shear</button>
      <button type="button" data-matrix="1.5 0 0 0.5">Stretch</button>
      <button type="button" data-matrix="-1 0 0 1">Mirror</button>
      <button type="button" data-matrix="1 2 0.5 1">Flatten</button>
    </div>
    <svg viewBox="-300 -170 600 340" role="img" aria-label="The plane, warped by the matrix">
      <defs>
        <radialGradient id="matrix-fade"><stop offset="0.55" stop-color="white"></stop><stop offset="1" stop-color="black"></stop></radialGradient>
        <mask id="matrix-edges"><rect x="-300" y="-170" width="600" height="340" fill="url(#matrix-fade)"></rect></mask>
      </defs>
      <g mask="url(#matrix-edges)">
        <g class="paper"></g>
        <path class="warp i"></path>
        <path class="warp j"></path>
      </g>
      <rect class="unit" x="0" y="-56" width="56" height="56"></rect>
      <polygon class="image"></polygon>
      <g class="arrow i"><line></line><polygon></polygon><text>î</text><circle class="handle" r="18"></circle></g>
      <g class="arrow j"><line></line><polygon></polygon><text>ĵ</text><circle class="handle" r="18"></circle></g>
    </svg>
  </t-scope>
</div>

<script type="module" data-show-source>
  import { scopeOf } from "./tangle.js";

  const root = document.querySelector("#matrix");
  const scope = scopeOf(root);
  const svg = root.querySelector("svg");
  const unit = 56; // pixels per unit, with y pointing up
  const px = (x, y) => [x * unit, -y * unit]; // an [x, y] pair prints as "x,y" in SVG attributes

  // The paper grid never changes, so draw it once. The axes are a little darker.
  const lines = [];
  for (let x = -5; x <= 5; x++) lines.push(`<line class="${x ? "" : "axis"}" x1="${x * unit}" x2="${x * unit}" y1="-170" y2="170"/>`);
  for (let y = -3; y <= 3; y++) lines.push(`<line class="${y ? "" : "axis"}" x1="-300" x2="300" y1="${y * unit}" y2="${y * unit}"/>`);
  svg.querySelector(".paper").innerHTML = lines.join("");

  const [warpI, warpJ] = svg.querySelectorAll(".warp");
  const image = svg.querySelector(".image");
  const arrows = [...svg.querySelectorAll(".arrow")].map((g, i) => ({
    g, x: ["a", "b"][i], y: ["c", "d"][i],
    line: g.querySelector("line"), head: g.querySelector("polygon"),
    label: g.querySelector("text"), handle: g.querySelector(".handle"),
  }));

  // Draws an arrow from the origin to (x, y), in pixels: a line, a head and a label past the tip.
  function drawArrow({ line, head, label, handle }, x, y) {
    const length = Math.hypot(x, y);
    const [ux, uy] = length ? [x / length, y / length] : [1, 0];
    const size = Math.min(14, length); // a short arrow gets a smaller head
    const [bx, by] = [x - ux * size, y - uy * size];
    line.setAttribute("x2", bx);
    line.setAttribute("y2", by);
    head.setAttribute("points", `${x},${y} ${bx - uy * size * 0.45},${by + ux * size * 0.45} ${bx + uy * size * 0.45},${by - ux * size * 0.45}`);
    label.setAttribute("x", x + ux * 20);
    label.setAttribute("y", y + uy * 20);
    handle.setAttribute("cx", x);
    handle.setAttribute("cy", y);
  }

  // Redraws the plane whenever a, b, c or d changes (and so det, which is computed from them).
  scope.effect((s) => {
    const [a, b, c, d] = ["a", "b", "c", "d"].map((name) => s.get(name));
    const map = (x, y) => px(a * x + b * y, c * x + d * y);

    // The image of every grid line. Lines that were vertical now run along ĵ, the others along î.
    const along = (from, to) => `M${from}L${to}`;
    const n = 12;
    const vertical = [], horizontal = [];
    for (let k = -n; k <= n; k++) {
      vertical.push(along(map(k, -n), map(k, n)));
      horizontal.push(along(map(-n, k), map(n, k)));
    }
    warpJ.setAttribute("d", vertical.join(""));
    warpI.setAttribute("d", horizontal.join(""));

    image.setAttribute("points", [map(0, 0), map(1, 0), map(1, 1), map(0, 1)].join(" "));
    svg.classList.toggle("is-flipped", s.get("det") < 0);

    drawArrow(arrows[0], ...map(1, 0));
    drawArrow(arrows[1], ...map(0, 1));
  });

  // Dragging an arrow's tip sets its column of the matrix. set() doesn't apply min, max or
  // step, so the values are rounded and clamped here.
  const fit = (v) => Math.min(2, Math.max(-2, Math.round(v * 10) / 10));
  for (const { g, x, y, handle } of arrows) {
    handle.addEventListener("pointerdown", (event) => {
      stopTween();
      handle.setPointerCapture(event.pointerId);
      g.classList.add("is-dragging");
      const move = (event) => {
        const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
        scope.setValues({ [x]: fit(p.x / unit), [y]: fit(-p.y / unit) });
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("lostpointercapture", () => {
        handle.removeEventListener("pointermove", move);
        g.classList.remove("is-dragging");
      }, { once: true });
    });
  }

  // A preset glides to its matrix: every frame sets the four variables a little further along.
  let frame = null;
  const stopTween = () => cancelAnimationFrame(frame);
  for (const button of root.querySelectorAll("[data-matrix]")) {
    button.addEventListener("click", () => {
      stopTween();
      const names = ["a", "b", "c", "d"];
      const from = names.map((name) => scope.peek(name));
      const to = button.dataset.matrix.split(" ").map(Number);
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / 600);
        const ease = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
        scope.setValues(Object.fromEntries(names.map((name, i) => [name, from[i] + (to[i] - from[i]) * ease])));
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    });
  }
  // Dragging a number in the formula takes over from a running preset.
  root.querySelector("t-math").addEventListener("pointerdown", stopTween);
</script>

<style data-show-source>
  .matrix-demo { --i: light-dark(#246bce, #75a7ff); --j: light-dark(#b45b1b, #ffad66); }
  .i-hat { color: light-dark(#246bce, #75a7ff); font-style: italic; }
  .j-hat { color: light-dark(#b45b1b, #ffad66); font-style: italic; }

  .matrix-demo .presets { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.4rem; margin: 0.25rem 0 1rem; }
  .matrix-demo .presets button { margin: 0; }
  .matrix-demo svg { display: block; width: 100%; height: auto; }

  .matrix-demo .paper line { stroke: currentColor; stroke-opacity: 0.07; }
  .matrix-demo .paper .axis { stroke-opacity: 0.25; }
  .matrix-demo .warp { fill: none; stroke-width: 1.25; stroke-opacity: 0.35; }
  .matrix-demo .warp.i { stroke: var(--i); }
  .matrix-demo .warp.j { stroke: var(--j); }

  .matrix-demo .unit { fill: none; stroke: currentColor; stroke-opacity: 0.45; stroke-dasharray: 3 4; }
  .matrix-demo .image { fill: var(--i); fill-opacity: 0.16; stroke: currentColor; stroke-opacity: 0.5; stroke-linejoin: round; }
  .matrix-demo .is-flipped .image { fill: var(--tangle-error); }

  .matrix-demo .arrow line { stroke-width: 3.5; stroke-linecap: round; }
  .matrix-demo .arrow.i { stroke: var(--i); fill: var(--i); }
  .matrix-demo .arrow.j { stroke: var(--j); fill: var(--j); }
  .matrix-demo .arrow text { stroke: none; font: italic 600 20px Georgia, serif; text-anchor: middle; dominant-baseline: middle; pointer-events: none; }
  .matrix-demo .handle { stroke: none; fill-opacity: 0; cursor: grab; touch-action: none; transition: fill-opacity 120ms; }
  .matrix-demo .handle:hover, .matrix-demo .is-dragging .handle { fill-opacity: 0.18; }
  .matrix-demo .is-dragging .handle { cursor: grabbing; }
</style>
</section>

<section class="install">

## One file, no build step

Add two lines to your page's `<head>`, or to your blog's layout:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/koaning/vangle/tangle.min.css">
<script type="module" src="https://cdn.jsdelivr.net/gh/koaning/vangle/tangle.min.js"></script>
```

That's the whole setup. KaTeX, Vega and the other heavy libraries load only on pages that use them.

In a notebook, `pip install vangle` gives you the same elements in marimo, and their variables in
Python: see [In a notebook](docs/notebooks.md).

</section>

<section class="agents">

## Agents write it too

A vangle page is HTML with a handful of elements, so an agent writes one as easily as you do.
Every docs page has a Markdown twin with examples to copy, and [llms.txt](llms.txt) lists them
all.

</section>

<section class="gallery">

## From the gallery

<!-- cards Gallery -->

</section>

<section class="cta">

## Write your first reactive paragraph

<p class="buttons"><a class="button" href="docs/getting-started.html">Get started</a></p>

</section>

<footer>Original Tangle © Bret Victor, MIT license.</footer>
