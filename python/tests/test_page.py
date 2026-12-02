import pytest

import vangle


def test_exposed_names_become_synced_traits():
    page = vangle.Page("<t-num name='w'>4</t-num>", expose=["w", "h"])
    assert page.w is None and page.h is None
    assert {"w", "h"} <= set(page.trait_names(sync=True))
    page.w = 10
    assert page.w == 10


def test_starting_values():
    assert vangle.Page("", expose=["w"], w=3).w == 3


def test_pages_keep_their_own_traits():
    a = vangle.Page("", expose=["w"])
    c = vangle.Page("", expose=["h"])
    assert isinstance(a, vangle.Page) and isinstance(c, vangle.Page)
    assert not hasattr(c, "w") and not hasattr(a, "h")


@pytest.mark.parametrize("name", ["markdown", "layout", "_w", "class", "a-b", "1x"])
def test_bad_names(name):
    with pytest.raises(ValueError):
        vangle.Page("", expose=[name])


def test_values_must_be_exposed():
    with pytest.raises(TypeError):
        vangle.Page("", expose=["w"], h=1)
