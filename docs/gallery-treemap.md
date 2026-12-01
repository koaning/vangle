# The project as a treemap

Every file in vangle's repository, as a rectangle as big as the file. Folders hold their files,
so you can see at a glance where the code is: the elements, the docs, or the tests. Click a
folder to zoom in, and the breadcrumbs to come back out.

<t-scope class="example" data-show-source>
  <p>Sizing files by <t-choice name="measure" options="lines, kb">lines</t-choice>.</p>
  <p class="treemap-readout"><t-out expr="pointing"></t-out></p>
  <t-fetch name="files" url="data/project-files.json"></t-fetch>
  <t-let name="pointing" expr="!hovered ? 'Point at a file to see its share.'
    : `${hovered.path.join('/')}: ${hovered.value.toLocaleString()} ${measure}, ${(100 * hovered.value / total).toFixed(1)}% of the project.`"></t-let>
  <t-let name="total" expr="(files ?? []).reduce((sum, f) => sum + f[measure], 0)"></t-let>
  <t-treemap hover="hovered" path="file" sep="/" value="size" height="520">
    <script type="text/plain">
    (files ?? []).map((f) => ({ file: f.file, size: f[measure] }))
    </script>
  </t-treemap>
</t-scope>

How it's made:

- **The data** is [`data/project-files.json`](data/project-files.json): one row per file,
  `{ "file": "src/core/scope.js", "lines": 330, "kb": 12.4 }`. A
  [`<t-fetch>`](t-fetch.md) loads it into the variable `files`.
- **The tree** comes from the rows. `path="file" sep="/"` splits each file path into folders,
  and the [`<t-treemap>`](t-treemap.md) adds up the sizes inside each folder.
- **The size** is whichever column `measure` names. The expression copies it into a `size`
  column, so switching between lines and KB redraws the map, and the rectangles slide to their new sizes.
- **The readout** uses `hover="hovered"`, which holds the rectangle under the pointer, with its
  `path` and `value`.

The readout sits on a line of its own that never wraps, so a long file name can't push the map
down while you move across it.

<style>
  .treemap-readout { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>

The generated bundles, `tangle.js` and `tangle.css`, are left out. They would just be the
`src/` folder a second time.
