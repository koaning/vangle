# In a notebook

`VangleWidget` puts vangle Markdown in a [marimo](https://marimo.io) notebook, or any other
notebook that runs [anywidget](https://anywidget.dev). The page variables you list in `expose`
become attributes in Python: they follow the reader's drag, and setting one moves the page.

<t-scope class="example">
  <p class="notebook-line">A <t-num name="w" min="1" max="20">4</t-num> m wide room takes
    <t-out expr="Math.ceil(w / 0.6)" format="%d"></t-out> boards of 60 cm.</p>
  <pre class="notebook-python"><code>&gt;&gt;&gt; widget.w
<t-out expr="w" format="%d"></t-out></code></pre>
</t-scope>

The box below the sentence stands in for the notebook: drag the 4, and `widget.w` in Python follows like this.
The widget is made with:

```python
from vangle import VangleWidget

widget = VangleWidget(
    'A <t-num name="w" min="1" max="20">4</t-num> m wide room takes '
    '<t-out expr="Math.ceil(w / 0.6)" format="%d"></t-out> boards of 60 cm.',
    expose=["w"],
)
widget        # shows it
widget.w      # 4, and it follows the reader's drag
widget.w = 10 # moves the number on the page
```

`name="w"` puts the `<t-num>`'s value in a page variable called `w`. The `<t-out>` reads it, and
`expose=["w"]` makes it `widget.w` in Python too.

## Install it

```
pip install vangle
```

or `uv add vangle`. It needs Python 3.10 or newer, and brings anywidget with it. The widget ships
with its own copy of vangle's JavaScript and styles, so it works offline. A few elements load a
library from a CDN when the Markdown uses them, as on any page: KaTeX for `<t-math>` and
`<t-formula-dag>`, Vega, Plot, d3 and JSXGraph for the charts and graphs, and CodeMirror for
`<t-codecell>`.

## In marimo {#marimo}

Wrap the widget in `mo.ui.anywidget`, so the cells that read a variable run again when the reader
changes it:

```python
widget = mo.ui.anywidget(VangleWidget(markdown, expose=["w"]))
```

```python
mo.stop(widget.w is None)
f"The room is {widget.w} m wide."
```

An exposed variable is `None` until the page reports it, a moment after the widget is shown. That's
what the `mo.stop` is for. The widget follows marimo's light or dark theme.

## Starting values {#values}

Keyword arguments set exposed variables before the page shows, and they win over the page's own
starting values:

```python
VangleWidget(markdown, expose=["w"], w=12)
```

Python can't set a variable that the page computes with an expression, such as a `<t-let>`. The
page keeps its own value and logs a warning in the browser console.

## Scripts {#scripts}

A `<script>` in the Markdown runs once the page is rendered. It gets two names: `scope`, the
widget's variables (`scope.get`, `scope.set`, `scope.effect`, as in [JavaScript](javascript.md)),
and `root`, the element that holds the page. It can't `import`. Whatever a script puts in an
exposed variable reaches Python, arrays and objects included:

```python
VangleWidget(
    """
<t-num name="n" min="1" max="50">10</t-num> squares.

<script>
  scope.effect((s) => s.set("squares", Array.from({ length: s.get("n") }, (_, i) => i * i)));
</script>
""",
    expose=["n", "squares"],
)
```

## How often Python hears {#throttle}

The page redraws on every change, in the browser. Python hears about a change at most once every
`throttle_ms` milliseconds, 50 by default, and the last value always arrives. Set it lower when the
Python side is quick and should keep up with a drag, or higher when it's slow:

```python
VangleWidget(markdown, expose=["w"], throttle_ms=200)
```

`throttle_ms` is an attribute too, so a cell can change it while the widget is showing.

## Reference {#reference}

| Argument | |
|---|---|
| `markdown` | The page, in vangle Markdown: the Markdown of these docs, with `t-*` elements and `<script>`s. Setting `widget.markdown` later draws the page again. |
| `expose` | The page variables that become attributes. A name must be a valid Python name that doesn't start with `_`, and can't be one the widget already has, such as `markdown` or `layout`. |
| `throttle_ms` | How often, at most, a change reaches Python, in milliseconds. 50 by default. |
| `**values` | Starting values for exposed variables. |

## The demo notebook {#demo}

The repository has a marimo notebook that shows all of this, with charts that compare what the page
and Python each redraw during a drag: [`python/demo.py`](https://github.com/koaning/vangle/blob/main/python/demo.py).
In a clone of the repository, `make notebook` opens it.

<style>
  .notebook-line { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
  .notebook-python { margin-bottom: 0; white-space: pre; overflow: hidden; font-variant-numeric: tabular-nums; }
</style>
