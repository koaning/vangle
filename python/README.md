# vangle for notebooks

`vangle.Page` renders vangle Markdown as an [anywidget](https://anywidget.dev), and turns the page
variables you list in `expose` into traits the notebook can read and set.

```python
import vangle

page = vangle.Page(
    'A <t-num name="w" min="1" max="20">4</t-num> metre wide room.',
    expose=["w"],
)
page        # show it
page.w      # 4, and it follows the reader's drag
page.w = 10 # moves the number on the page
```

`name="w"` puts the element's value in the page variable `w`. Other elements read it, and so does
Python through `page.w`. Run `make build` in the repository root first: it writes the widget's
JavaScript into `src/vangle/static/`.

A `<script>` in the Markdown runs once the page is rendered, with two names defined: `scope`, the
widget's variables (`scope.get`, `scope.set`, `scope.define`), and `root`, the element holding the
page. It can't `import`. Anything it puts in an exposed variable reaches Python, arrays included.

The demo, which shows all of this, is one notebook. Run `make notebook` in the repository root: it
builds the widget's JavaScript and opens `demo.py` in a marimo sandbox. The sandbox gets its
packages from the top of `demo.py`, which installs vangle from this folder, so
`uvx marimo edit --sandbox demo.py` works too once the widget is built.
