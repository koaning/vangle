# Using it on a blog

vangle is made for static sites. Here's how it fits with layouts, Markdown, KaTeX and
content security policies.

## Add it to your layout

Copy `tangle.js` and `tangle.css` into your static assets folder and include them in
the base template, so every post can use the elements:

```html
<link rel="stylesheet" href="/assets/tangle.css">
<script type="module" src="/assets/tangle.js"></script>
```

Or skip the copying and load them from jsDelivr:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/koaning/vangle/tangle.min.css">
<script type="module" src="https://cdn.jsdelivr.net/gh/koaning/vangle/tangle.min.js"></script>
```

These serve the newest release. A post stays up for years, so pin it to the release you wrote it
with: add `@v` and the version after `vangle`, such as the newest one in the
[changelog](changelog.md). While vangle is on 0.x, a new minor version can change how things work.

Pages without any `t-*` elements pay only for downloading the file, about 40 KB gzipped.
Nothing else is loaded or run. Formulas fetch KaTeX only when they appear.

## Markdown {#markdown}

Most Markdown processors pass HTML through, so the elements work in a Markdown post as-is. Some need
a setting to allow raw HTML:

| Generator | Setting |
|---|---|
| Hugo (Goldmark) | `markup.goldmark.renderer.unsafe = true` |
| markdown-it (Eleventy, VitePress, …) | `html: true`. Eleventy turns it on by default. |
| Jekyll (kramdown), Python-Markdown | Raw HTML is allowed by default. |

### Inline elements in a paragraph

Inside a paragraph, Markdown still processes the text *between* tags. That's harmless for
`<t-num>3</t-num>`, but TeX suffers: `_` and `*` may become
emphasis, and backslash escapes like `\,` lose their backslash. For formulas inside a
paragraph, put the TeX in the `tex` attribute, which Markdown leaves alone:

```html
A circle of radius <t-num name="r">2</t-num> has area <t-math tex="\pi r^2 = \val[%.2f]{Math.PI * r ** 2}"></t-math>.
```

### Display formulas

A `<t-math display>` tag on its own line, after a blank line, starts an HTML block
in CommonMark. Its content is left untouched as long as it contains no blank lines:

```html
Some text before.

<t-math display>
  x_{1,2} = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}
</t-math>

Some text after.
```

## KaTeX setup {#katex}

By default the first `<t-math>` on a page imports KaTeX 0.19.0 from jsDelivr and adds
its stylesheet. You have three other options:

- **Your blog already loads KaTeX.** If `window.katex` exists (from a regular
  `<script>` tag before `tangle.js`), vangle uses it, and adds no second stylesheet
  if one with "katex" in its URL is already on the page. KaTeX's auto-render extension only touches
  `$…$` delimiters, so it doesn't conflict with `<t-math>`.
- **Self-host KaTeX** by pointing vangle at your copy before any formula loads:
  ```html
  <script>
    window.TangleConfig = {
      katexUrl: "/assets/katex/katex.mjs",
      katexCssUrl: "/assets/katex/katex.min.css",
    };
  </script>
  ```
- **From a module**, call `configure({ katexUrl, katexCssUrl })`
  (see the [JavaScript API](javascript.md#configuration)).

## Content Security Policy

Expressions are compiled with `new Function`, so a site that sends a CSP header needs
`'unsafe-eval'` in `script-src`. If you load KaTeX from jsDelivr, also allow
`https://cdn.jsdelivr.net` in `script-src`, `style-src` and `font-src`.
Most static hosts send no CSP, so there's usually nothing to do.

## Several posts on one page

All elements on a page share variables unless you scope them. If your index page renders full posts,
wrap each one in a [`<t-scope>`](t-scope.md) in the template, so two posts
that both use `x` don't interfere with each other.

## In a dialog {#dialog}

vangle has no modal element, because HTML has one. (For a note that doesn't block the page, use
[`<t-popover>`](t-popover.md).) Put elements in a `<dialog>` and open it with
an invoker button (`commandfor` names the dialog, `command="show-modal"` opens it). It needs no
script. The elements in it share variables with the rest of the page as usual. The click-to-type box and
the [`<t-select>`](t-select.md) menu open inside the dialog, and <kbd>Esc</kbd> closes them before it
closes the dialog.

A dialog sizes itself to its content and centers itself, so give it a fixed width. Otherwise it grows
and shifts sideways whenever a value in it gets longer.

<t-scope class="example" data-show-source="open">
  <p><button commandfor="drop-settings" command="show-modal">Change the drop</button></p>
  <p class="readout">From <t-out expr="h">10</t-out> m at <t-out expr="g" format="%.2f">3.72</t-out> m/s²,
    a ball falls for <t-out expr="Math.sqrt(2 * h / g)" format="%.1f">2.3</t-out> s.</p>
  <dialog id="drop-settings" class="settings" closedby="any" aria-labelledby="drop-title">
    <header><span id="drop-title">The drop</span>
      <button commandfor="drop-settings" command="close" aria-label="Close">×</button></header>
    <p>Height <t-num name="h" min="1" max="1000">10</t-num> m</p>
    <p>On <t-select name="g" options="Mercury:3.70, Venus:8.87, Earth:9.81, the Moon:1.62, Mars:3.72,
        Jupiter:24.79, Io:1.80, Europa:1.31, Titan:1.35, Pluto:0.62">Mars</t-select></p>
  </dialog>
</t-scope>

<style data-show-source>
  /* One line each, so values of any length don't wrap or move what's below. */
  .readout, dialog.settings p {
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    font-variant-numeric: tabular-nums;
  }
  /* A fixed width, so the dialog doesn't resize and re-center as the values change. */
  dialog.settings {
    box-sizing: border-box; width: min(20rem, calc(100vw - 32px)); padding: 0 0 16px;
    border: 1px solid color-mix(in srgb, currentColor 15%, transparent); border-radius: 10px;
    background: var(--tangle-surface); color: inherit; box-shadow: 0 8px 28px rgb(0 0 0 / 0.16);
  }
  dialog.settings::backdrop { background: rgb(0 0 0 / 0.2); }
  dialog.settings header {
    display: flex; align-items: center; justify-content: space-between; padding: 6px 6px 6px 14px;
    border-bottom: 1px solid color-mix(in srgb, currentColor 10%, transparent);
    font: 600 13px ui-sans-serif, system-ui, sans-serif;
  }
  dialog.settings header span { opacity: 0.75; }
  dialog.settings header button {
    width: 26px; height: 26px; margin: 0; padding: 0; border: 0; border-radius: 6px;
    background: none; color: inherit; font-size: 18px; line-height: 1; opacity: 0.6; cursor: pointer;
  }
  dialog.settings header button:hover { opacity: 1; background: color-mix(in srgb, currentColor 10%, transparent); }
  dialog.settings p { margin: 12px 18px 0; }
</style>

## Feeds and readers without JavaScript

RSS readers and reading modes don't run scripts. What they show:

- `<t-num>` and `<t-choice>` show their text: the starting value or option.
- `<t-out>` shows whatever fallback text you put inside it. Writing the starting result there
  keeps sentences readable.
- `<t-math>` shows its raw TeX source.
