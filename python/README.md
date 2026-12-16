# vangle

Explorable explanations in your notebook. `VangleWidget` renders
[vangle](https://koaning.github.io/vangle/) Markdown as an [anywidget](https://anywidget.dev), for
[marimo](https://marimo.io) and other notebooks that run anywidget. The page variables you list in
`expose` become attributes in Python: they follow the reader's drag, and setting one moves the page.

```
pip install vangle
```

```python
from vangle import VangleWidget

widget = VangleWidget(
    'A <t-num name="w" min="1" max="20">4</t-num> metre wide room.',
    expose=["w"],
)
widget        # shows it
widget.w      # 4, and it follows the reader's drag
widget.w = 10 # moves the number on the page
```

`name="w"` puts the `<t-num>`'s value in the page variable `w`. Other elements on the page read it,
and `expose=["w"]` makes it `widget.w` in Python too. In marimo, wrap the widget in
`mo.ui.anywidget(...)` so the cells that read `widget.w` rerun as the reader drags.

The [docs page](https://koaning.github.io/vangle/docs/notebooks.html) covers starting values,
`<script>`s in the Markdown and `throttle_ms`, and the [vangle docs](https://koaning.github.io/vangle/)
list every element you can use.

## Working on it

The widget's JavaScript is built from the repository's `src/` by `make build`, which writes it to
`src/vangle/static/`. From the repository root:

- `make notebook` builds it and opens [`demo.py`](https://github.com/koaning/vangle/blob/main/python/demo.py),
  which shows all of the above, in a marimo sandbox that installs vangle from this folder.
- `make wheel` builds the wheel in `dist/` and runs `tests/` against it.
- `make pypi` builds and tests it, and uploads it to PyPI. The version comes from `package.json`.
