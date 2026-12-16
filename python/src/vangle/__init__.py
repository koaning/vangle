"""vangle as a notebook widget: Markdown with live elements, whose variables are traits."""

import importlib.metadata
import keyword
import pathlib
import re

import anywidget
import traitlets

__all__ = ["VangleWidget", "__version__"]

__version__ = importlib.metadata.version("vangle")

_STATIC = pathlib.Path(__file__).parent / "static"
_NAME = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")


class _WidgetBase(anywidget.AnyWidget):
    _esm = _STATIC / "widget.js"
    _css = _STATIC / "widget.css"

    markdown = traitlets.Unicode("").tag(sync=True)
    expose = traitlets.List(traitlets.Unicode()).tag(sync=True)
    throttle_ms = traitlets.Int(50).tag(sync=True)
    # Bumped by the page when it applies a change from Python and sends it back,
    # so marimo sees an update from the page and reruns the cells that read it.
    _rev = traitlets.Int(0).tag(sync=True)


_classes: dict[tuple[str, ...], type] = {}


def _page_class(names: tuple[str, ...]) -> type:
    """A VangleWidget subclass with one synced trait per exposed variable, cached by the names."""
    if names not in _classes:
        traits = {name: traitlets.Any(None, allow_none=True).tag(sync=True) for name in names}
        _classes[names] = type("VangleWidget", (VangleWidget,), traits)
    return _classes[names]


class VangleWidget(_WidgetBase):
    """Render vangle Markdown, and sync the page variables in ``expose`` with traits.

    ``VangleWidget(md, expose=["w"])`` gives ``widget.w``: the page variable ``w`` (``None`` until the
    page sets it), which follows the reader and which Python can set. Keyword
    arguments set starting values that win over the page's own.
    """

    def __new__(cls, markdown: str = "", expose=(), **values):
        names = tuple(expose)
        for name in names:
            if not _NAME.match(name) or keyword.iskeyword(name) or name.startswith("_"):
                raise ValueError(f"{name!r} can't be exposed: use a name like w or launch_angle")
            if hasattr(_WidgetBase, name):
                raise ValueError(f"{name!r} can't be exposed: the widget already has an attribute with that name")
        if len(set(names)) != len(names):
            raise ValueError("expose lists a name twice")
        unknown = set(values) - set(names) - {"throttle_ms"}
        if unknown:
            raise TypeError(f"not exposed, so they can't be set: {', '.join(sorted(unknown))}")
        return super().__new__(_page_class(names) if cls is VangleWidget else cls)

    def __init__(self, markdown: str = "", expose=(), **values):
        super().__init__(markdown=markdown, expose=list(expose), **values)

    def __repr__(self):
        shown = ", ".join(f"{n}={getattr(self, n)!r}" for n in self.expose)
        return f"VangleWidget({shown})"
