# Changelog

What changed in each release of vangle. Versions follow [semantic versioning](https://semver.org/):
while vangle is on 0.x, a new minor version (0.3.0) can change how things work, and a patch
(0.2.1) only fixes things. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## Unreleased

### Added

- Light- and dark-mode preview screenshots on the element and gallery cards on the front page and
  the [docs overview](index.md).

### Changed

- [`<t-paint>`](t-paint.md) now follows the page's light and dark theme: its paper defaults to
  `--tangle-surface` (`#fff` in light mode, `#22201d` in dark mode), its starting ink to
  `currentColor`, and its `transparent` checkerboard adapts to dark mode. Both `color` and
  `background` accept two colors (`"#246bce #75a7ff"`) for light and dark mode. Set
  `background="white"` and `color="#000000"` if a page needs a white PNG in dark mode too.

## 0.4.0 - 2026-12-16

### Added

- vangle is on PyPI: `pip install vangle`, then `from vangle import VangleWidget` puts vangle
  Markdown in a marimo notebook, and the page variables in `expose` become Python attributes. The
  new [In a notebook](notebooks.md) page shows how, with a live example.
- [`<t-slider>`](t-slider.md): a slider for a number. A click on the track doesn't jump the
  thumb there. It glides there with an ease-in-out, and the variable passes through every value on
  the way, so readouts and charts sweep along with it. `duration` sets how long that takes (1000 ms
  by default, `0` to jump). Keep the button down and drag, and the glide bends toward the pointer.
  `easing` picks the curve: `ease-out`, `linear`, `ease-out-back` (a little past the spot and back),
  any CSS `cubic-bezier(…)`, and others. With `smooth`, the values on the way are finer than the
  step, so a chart moves on every frame instead of in steps, and the slider still lands on a step.
  The slider only glides for its own clicks: when another element changes the variable, the
  thumb is there at once, and `duration="0"` turns off all motion.
- [`<t-slider2d>`](t-slider2d.md): a square pad that sets two variables at once, `x` from left to
  right and `y` from bottom to top, and glides like `<t-slider>`.
- `scrub` on [`<t-codecell>`](t-codecell.md): the reader drags a number in the code sideways to
  change it, and the cell runs as it changes, so a parameter can be explored without first
  making it a `<t-num>`. The step follows the number's decimals, Shift takes bigger steps and
  Alt smaller ones. A minus sign comes and goes as the number crosses zero.

### Changed

- The docs have a new front page, and an [overview](index.md) that shows every page as a card
  with a one-line summary. Getting started moved to [getting-started.md](getting-started.md), so
  update links that pointed at `docs/index.html` for the tutorial.
- The notebook widget `vangle.Page` is now `vangle.VangleWidget`. Replace `vangle.Page(...)` with
  `VangleWidget(...)`, imported with `from vangle import VangleWidget`. Its arguments are the same.
- `<t-slider>` is now a built-in element. A page that defines its own `<t-slider>`, as the
  [Your own elements](custom-elements.md#slider) example used to, gets an error when it does so
  after loading vangle. Rename yours (the example now calls it `<t-range>`) or use the built-in.

## 0.3.0 - 2026-12-02

### Added

- [`<t-btn>`](t-btn.md): a button with vangle's look. `name="runs"` adds one to `runs` per
  press, so whatever reads it runs again: a simulation reruns without any JavaScript. With
  `toggle`, the variable is `true` or `false` and a press flips it. A ring fades out for a second
  after each press. `hover="h"` makes `h` true while the pointer or the keyboard is on the button,
  and a `t-hover` event fires, so a page can preview what a press would do with `scope.preview`.
- [`<t-story>`](t-story.md): a story told in steps. Each `<t-step>` is a box in a chain, and
  the active step's text sits beside it, with ‹ › and the step's title on a bar above. The reader
  clicks through it; the page never scrolls by itself. The text panel is as tall as the longest
  step, so nothing below it moves. `name="step"` puts the step in a variable, so a chart or a
  simulation can change with the story. A `step` event fires before anything redraws, and the
  classes `is-stepping`, `is-stepping-forward` and `is-stepping-back` let CSS animate what a new
  step draws. The docs page tells a skydive, adding air, a parachute and wind one step at a
  time, and each chart's line moves to the new step's shape, with the old one dashed in its wake.
- `vangle.Page`, a widget for [marimo](https://marimo.io) and other notebooks that run
  [anywidget](https://anywidget.dev). It renders vangle Markdown, and the variables you list in
  `expose` become attributes in Python: `page.w` follows the reader's drag, and `page.w = 10`
  moves the number on the page. It isn't on PyPI yet; see
  [its README](https://github.com/koaning/vangle/tree/main/python) to run it from the repository.
- [How it works inside](internals.md) explains the layers, and what happens when you drag, as
  stories you click through.
- The [matrix gallery page](gallery-matrix.md) previews a preset while you hover it, and the
  gallery's buttons are `<t-btn>`s.
- [Using it on a blog](blogging.md#dialog) has a section on vangle inside a `<dialog>`, with a
  live example.

### Fixed

- Dragging a number works inside a shadow root, for example in a web component or a notebook
  widget.
- Inside a native `<dialog>`, the click-to-type field of a `<t-num>` and the menu of a
  `<t-select>` open in the dialog. Before, in a modal dialog, they opened behind its backdrop and
  couldn't be used.

## 0.2.0 - 2026-12-02

The first release. To pin a page to it, add `@v` and this version after `vangle` in the jsDelivr
URL. Without a version, the URL loads the newest release.

### Added

- [`<t-popover>`](t-popover.md): a note that opens from an underlined word or number, or
  from an icon in a corner of a box (`corner="top-right"`). It opens in the top layer, so it never
  moves the page, and its contents can be live elements. Hover to peek, click to keep it open
  while you drag numbers elsewhere.
- `version`, exported by `tangle.js`: the version of the file you loaded.
- This changelog, and `make release`.
- Everything from before releases had versions:
  - Values the reader changes: `<t-num>`, `<t-choice>`, `<t-select>` and `<t-text>`, with
    `previous` to keep the value from before a change.
  - Variables and results: `<t-var>`, `<t-let>`, `<t-out>`, `<t-fetch>` and `<t-scope>`.
  - Code and markup: `<t-call>`, `<t-tag>` and `<t-codecell>`.
  - Math and diagrams: `<t-math>`, `<t-formula-dag>` and `<t-flow>`.
  - Charts and data: `<t-vega>`, `<t-obsplot>`, `<t-jsxgraph>`, `<t-graph>`, `<t-treemap>` and
    `<t-nested-table>`.
  - Drawing: `<t-paint>` and `<t-sketch>`.
  - Layout and debugging: `<t-panel>`, `<t-debug>` and `?tangle-debug`.
  - The JavaScript API: `scopeOf`, `Scope` (with `preview`, `commit` and `revert`), signals,
    `TangleElement`, `registerFunction`, `registerFormat`, `registerEngine`, `tangleCall` and
    `configure`.
  - The docs site, the gallery and `llms.txt`.

### Fixed

- The jsDelivr links in the README and the docs loaded `@v0.1.0`, a tag that was never made, so
  they didn't load at all. They now load the newest release.
- The best angle on the projectile gallery page sat outside the page's `<t-scope>` and couldn't
  show its value. It's now inside, and its derivation opens in a `<t-popover>`.
- The click-to-type field of a `<t-num>` and the menu of a `<t-select>` open above a popover
  they're in.
