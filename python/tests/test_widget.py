import json
import pathlib

import pytest

import vangle


def test_exposed_names_become_synced_traits():
    widget = vangle.VangleWidget("<t-num name='w'>4</t-num>", expose=["w", "h"])
    assert widget.w is None and widget.h is None
    assert {"w", "h"} <= set(widget.trait_names(sync=True))
    widget.w = 10
    assert widget.w == 10


def test_starting_values():
    assert vangle.VangleWidget("", expose=["w"], w=3).w == 3


def test_widgets_keep_their_own_traits():
    a = vangle.VangleWidget("", expose=["w"])
    c = vangle.VangleWidget("", expose=["h"])
    assert isinstance(a, vangle.VangleWidget) and isinstance(c, vangle.VangleWidget)
    assert not hasattr(c, "w") and not hasattr(a, "h")


@pytest.mark.parametrize("name", ["markdown", "layout", "_w", "class", "a-b", "1x"])
def test_bad_names(name):
    with pytest.raises(ValueError):
        vangle.VangleWidget("", expose=[name])


def test_values_must_be_exposed():
    with pytest.raises(TypeError):
        vangle.VangleWidget("", expose=["w"], h=1)


def test_version_comes_from_package_json():
    root = pathlib.Path(__file__).parents[2]
    assert vangle.__version__ == json.loads((root / "package.json").read_text())["version"]
