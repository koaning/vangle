# `<t-treemap>`

A hierarchy drawn as nested rectangles, each as big as its value. The tree is a JavaScript
expression over the page's variables, so the rectangles resize when the variables change.
Clicking a rectangle zooms into it, and the path you zoomed into is a variable. To show the
same numbers as a table, see [`<t-nested-table>`](t-nested-table.md).

<t-scope class="example" data-show-source>
  <p>Rent is <t-num name="rent" min="600" max="2400" step="50" format="$%d">1400</t-num> a month,
    and eating out is <t-num name="eatout" min="0" max="800" step="20" format="$%d">260</t-num>.</p>
  <t-treemap height="320" format="$%d">
    <script type="text/plain">
    {
      name: "Month",
      children: [
        { name: "Home", children: [
          { name: "Rent", value: rent },
          { name: "Energy", value: 110 },
          { name: "Internet", value: 45 } ] },
        { name: "Food", children: [
          { name: "Groceries", value: 420 },
          { name: "Eating out", value: eatout },
          { name: "Coffee", value: 60 } ] },
        { name: "Getting around", children: [
          { name: "Transit pass", value: 90 },
          { name: "Bike repairs", value: 25 } ] },
        { name: "Savings", value: 500 }
      ]
    }
    </script>
  </t-treemap>
</t-scope>

Click **Home** to zoom in, and the breadcrumbs above the map to zoom back out.

## Writing the tree

The expression goes in a `<script type="text/plain">` inside the element, or in a file named by
`src`. Like the `expr` of a [`<t-let>`](t-let.md), it can read the page's variables. It gives
back one of two things.

**A tree**: a node is `{ name, value, children }`.

| Key | Description |
|---|---|
| `name` | The label. Siblings need different names, since a [path](#name) is made of them. |
| `value` | A leaf's size, as a number. Or several numbers, `{ hours: 12, count: 5 }`, and the `value` attribute picks the one that sets the size. A parent's value is the sum of its children's. |
| `children` | The nodes inside it. |
| `color` | See [Colors](#colors). |
| `data` | An object to show in the tooltip. |

**Rows**: an array of objects, grouped into a tree by the columns that the `path` attribute names. Rows
with the same path add up. This is what a [`<t-fetch>`](t-fetch.md) of a CSV or a database query
usually gives you:

```html
<t-treemap path="team project" value="hours">
  <script type="text/plain">
  [ { team: "data", project: "pipeline", hours: 12 },
    { team: "data", project: "dashboards", hours: 6 },
    { team: "web", project: "checkout", hours: 9 } ]
  </script>
</t-treemap>
```

With `sep`, a single column holds the whole path, like a file path: `path="file" sep="/"`. If no
column is numeric, each row counts as one, so the rectangles count rows.

### Colors {#colors}

Each top-level branch gets a color from the theme's palette, and everything inside it keeps that
color, so a branch looks the same at every zoom level. A node's `color` overrides it, for that
node and the nodes inside it. A color is any CSS color, or two separated by a space for light and dark mode (`"#b45b1b #ffad66"`),
or a number from 1 to 8 for that palette color, as in [`<t-graph>`](t-graph.md#colors).

## Zooming and picking {#name}

- Clicking a parent zooms into it. Clicking a leaf picks it: it gets a ring, and the view goes to the
  leaf's parent. Click it again to let go.
- The breadcrumbs above the map go back up, and <kbd>Esc</kbd> goes up one level.
- With the keyboard, <kbd>Tab</kbd> moves through the rectangles and <kbd>Enter</kbd> zooms.

The `name` attribute puts the path in a page variable that other elements can read and that code can set. The path is
the array of names from the top down, and it's `[]` at the top:

```html
<t-treemap name="focus" …></t-treemap>
<p>Looking at <t-out expr="focus.join(' / ') || 'everything'"></t-out></p>
```

This works both ways. Setting `focus` to `["Food"]` zooms into Food, and setting it to `["Food", "Coffee"]` picks
Coffee. A path that doesn't exist, or doesn't exist any more after the tree changes, zooms as far
down it as the tree goes.

`hover="h"` holds the node under the pointer, or `null`: its `name`, `path`, `value`, `values`
(every column), and the other keys you gave it, like `data`.

## Styling {#styling}

The cells are plain `div`s, laid out with the squarified algorithm. Zooming in moves like a
camera: the cells inside grow out of the rectangle you clicked, and the rest slide off the edges
and fade. Zooming out does the reverse. When the numbers change, the cells slide to their new
sizes in a quarter of a second, and while they change quickly, as during a drag, they keep up
without sliding. With reduced motion turned on in the system settings, nothing moves.

| Class | What it is |
|---|---|
| `.tangle-treemap-crumbs` | The bar with the breadcrumbs and the total. |
| `.tangle-treemap-cell` | A rectangle, with a `.tangle-treemap-name` and a `.tangle-treemap-value`. `.is-open` on a parent drawn with its children inside, `.is-picked` on the picked node, `.is-hovered` on the hovered one. |
| `.tangle-treemap-tooltip` | The tooltip. |
| `.tangle-tree-error` | The message shown in place of the map when the expression throws. |

Each cell sets `--cell` to its color.

## Attributes {#attributes}

| Attribute | Default | Description |
|---|---|---|
| `height` | `400` | The height in pixels. The width is the element's. |
| `depth` | `2` | How many levels below the view to draw. Deeper parents are drawn filled, and clicking one zooms in. |
| `path` | | For rows: the columns that make the path, like `"team project"`. |
| `sep` | | For rows: split each path column on this, like `/`. |
| `value` | the first column | The column that sets the sizes. |
| `columns` | the numeric ones | The columns to add up, for the tooltip and the `hover` variable. |
| `format`, `format-<column>` | | How values are written, as in [`<t-out>`](t-out.md): `format="$%d"` for every column, or `format-kb="%.1f KB"` for one. |
| `src` | | A URL to load the expression from, instead of the `<script>` inside. A JSON file works. |
| `name` | | A variable for the path zoomed into or picked. See [Zooming and picking](#name). |
| `hover` | | A variable for the node under the pointer. |
| `label` | `Treemap` | The accessible name of the map. |

The attributes can change after the page loads, from code or a [`<t-tag>`](t-tag.md), and the map redraws.

Ported from `Treemap` in [wigglystuff](https://github.com/koaning/wigglystuff).
