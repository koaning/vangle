# `<t-nested-table>`

A hierarchy shown as a table with rows that open and close. Each value column comes with its
share of the total. Use it when the exact numbers matter more than the picture. It reads the
same trees and rows as [`<t-treemap>`](t-treemap.md).

<t-scope class="example" data-show-source>
  <p>The team spent <t-num name="pipeline" min="0" max="40" step="0.5" format="%.1f h">12.5</t-num>
    on the pipeline this week.</p>
  <t-nested-table path="team project" format-hours="%.1f h" percent="hours" expand="2">
    <script type="text/plain">
    [ { team: "data", project: "pipeline", hours: pipeline, tickets: 5 },
      { team: "data", project: "dashboards", hours: 6, tickets: 2 },
      { team: "web", project: "checkout", hours: 9.5, tickets: 7 },
      { team: "web", project: "search", hours: 4.25, tickets: 8 },
      { team: "web", project: "search", hours: 2, tickets: 1 } ]
    </script>
  </t-nested-table>
</t-scope>

The two rows for search add up to one, and the totals are the sums of the rows below them.

## Writing the tree

It's the same as for [`<t-treemap>`](t-treemap.md#writing-the-tree). The expression gives a tree
`{ name, value, children }`, or rows grouped by the `path` columns. A leaf's `value` is a number,
which makes one column called `value`, or `{ column: number }`, which makes a column for each key. With
rows, the columns are the numeric fields that aren't part of the path, or the ones that `columns` names.
If none are numeric, a `count` column counts the rows.

## Opening, closing and picking {#name}

- The ▸ opens a row and the ▾ closes it. With the name focused, <kbd>→</kbd> and <kbd>←</kbd>
  do the same.
- `expand` sets how many levels start open: `1` (the default) shows the top-level rows.
- Clicking a name picks it, and clicking it again goes back to its parent.

`name="focus"` puts the picked row's path in a page variable `focus`. Other elements can read it, and
code can set it:

```html
<t-nested-table name="focus" …></t-nested-table>
<p>Picked: <t-out expr="focus.join(' / ')"></t-out></p>
```

The path is the array of names from the top, `[]` when nothing is picked. Setting it opens the
rows down to that path. `hover="h"` holds the row under the pointer: its `name`, `path`, `value`,
`values` (every column) and its other keys.

## Attributes {#attributes}

| Attribute | Default | Description |
|---|---|---|
| `path` | | For rows: the columns that make the path, like `"team project"`. |
| `sep` | | For rows: split each path column on this, like `/`. |
| `columns` | the numeric ones | The value columns, in order. |
| `percent` | every column | Which columns get a share of the total next to them: a list, or `none`. |
| `expand` | `1` | How many levels start open. |
| `format`, `format-<column>` | | How values are written, as in [`<t-out>`](t-out.md): `format` for every column, `format-hours="%.1f h"` for one. |
| `src` | | A URL to load the expression from. A JSON file works. |
| `name` | | A variable for the picked path. |
| `hover` | | A variable for the row under the pointer. |
| `label` | `Table` | The accessible name of the table. |

## Styling {#styling}

It's a plain `<table>` in a `.tangle-nested-table`. Rows have `.is-root`, `.is-picked` and `.is-hovered`.
Each name cell has a `--level`, which sets its indent. Each share cell is a `.tangle-nested-table-share` with
a `--share` from 0% to 100%, which sets the length of its bar. When the tree has colors, each row has a
`.tangle-nested-table-swatch` in its branch's color, the same one a treemap gives it.

Ported from `NestedTable` in [wigglystuff](https://github.com/koaning/wigglystuff).
