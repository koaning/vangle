import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { CARD_GROUPS, DOCS, NAV, blocks, build, cards, inline, landing } from "../site/build.js";

test("every Markdown page builds to HTML", () => {
  const pages = build();
  for (const file of readdirSync(DOCS).filter((f) => f.endsWith(".md"))) {
    assert.match(pages[file.replace(/\.md$/, ".html")] ?? "", /<h1[^>]*>[\s\S]+<\/h1>/, `docs/${file}`);
  }
});

test("every page in the nav has Markdown", () => {
  for (const [, links] of NAV) {
    for (const [slug] of links) assert.ok(existsSync(join(DOCS, `${slug}.md`)), `docs/${slug}.md`);
  }
});

test("the landing page links into docs/, without the sidebar or pager", () => {
  const html = landing();
  assert.match(html, /<body class="landing">/);
  assert.match(html, /<link rel="stylesheet" href="tangle.css">/);
  assert.match(html, /<a href="docs\/getting-started.html">Docs<\/a>/);
  assert.doesNotMatch(html, /docs-nav|aria-current|class="pager"|<!-- cards/);
  const gallery = NAV.find(([heading]) => heading === "Gallery")[1];
  for (const [slug] of gallery) assert.ok(html.includes(`<a class="card" href="docs/${slug}.html">`), `index.html is missing a card for ${slug}`);
});

test("the docs overview has a card with a blurb for every other page in the nav", () => {
  const html = build()["index.html"];
  for (const [heading, links] of NAV) {
    const expectShot = CARD_GROUPS.includes(heading);
    for (const [slug] of links.filter(([slug]) => slug !== "index")) {
      const card = html.match(new RegExp(`<a class="card" href="${slug}\\.html">(<span class="card-shot">.+?</span>)?<h3>.+?</h3><p>(.*?)</p></a>`));
      assert.ok(card, `docs/index.html is missing a card for ${slug}`);
      assert.equal(Boolean(card[1]), expectShot, `${slug} card screenshot presence should be ${expectShot}`);
      if (expectShot) {
        assert.ok(existsSync(join(DOCS, "cards", `${slug}-light.webp`)), `missing docs/cards/${slug}-light.webp`);
        assert.ok(existsSync(join(DOCS, "cards", `${slug}-dark.webp`)), `missing docs/cards/${slug}-dark.webp`);
      }
      assert.match(card[2], /\S.*[.!?]$/, `the blurb for ${slug} isn't a sentence`);
      assert.doesNotMatch(card[2], /<a\b/, `the blurb for ${slug} has a link inside the card's link`);
    }
  }
});

test("cards for a group that isn't in the nav throw", () => {
  assert.throws(() => cards("Nope"), /no such group/);
});

test("llms.txt links to every docs page, and only to pages that exist", () => {
  const llms = readFileSync(join(DOCS, "../llms.txt"), "utf8");
  const linked = [...llms.matchAll(/\]\((docs\/[\w-]+\.md)\)/g)].map((m) => m[1]);
  for (const path of linked) assert.ok(existsSync(join(DOCS, "..", path)), path);
  for (const [, links] of NAV) {
    for (const [slug] of links) assert.ok(linked.includes(`docs/${slug}.md`), `llms.txt is missing docs/${slug}.md`);
  }
});

test("every llms.txt page line ends with keywords", () => {
  const llms = readFileSync(join(DOCS, "../llms.txt"), "utf8");
  for (const line of llms.split("\n").filter((l) => /^- \[.*\]\(docs\//.test(l))) {
    assert.match(line, /\. Keywords: \S.*\.$/, line.slice(0, 60));
  }
});

test("inline code is escaped and inline HTML passes through", () => {
  assert.equal(inline("Use `<t-num>` & <kbd>Enter</kbd>"), "Use <code>&lt;t-num&gt;</code> &amp; <kbd>Enter</kbd>");
  assert.equal(inline('<t-out expr="a * b > c">x</t-out>'), '<t-out expr="a * b > c">x</t-out>');
  assert.equal(inline("**bold**, *em* and `**code**`"), "<strong>bold</strong>, <em>em</em> and <code>**code**</code>");
  assert.equal(inline("a \\*literal\\* star &amp; entity"), "a *literal* star &amp; entity");
});

test("links to Markdown pages point at the HTML", () => {
  assert.equal(inline("[a](t-num.md)"), '<a href="t-num.html">a</a>');
  assert.equal(inline("[a](expressions.md#formats)"), '<a href="expressions.html#formats">a</a>');
  assert.equal(inline("[a](#views)"), '<a href="#views">a</a>');
  assert.equal(inline("[a](https://example.com/x.md)"), '<a href="https://example.com/x.md">a</a>');
});

test("headings take an optional id", () => {
  assert.equal(blocks("## Formats {#formats}"), '<h2 id="formats">Formats</h2>');
  assert.equal(blocks("# `<t-num>`"), "<h1><code>&lt;t-num&gt;</code></h1>");
});

test("tables", () => {
  assert.equal(
    blocks("| A | B |\n|---|---|\n| `x` | |"),
    "<table>\n<thead><tr><th>A</th><th>B</th></tr></thead>\n<tbody>\n<tr><td><code>x</code></td><td></td></tr>\n</tbody>\n</table>",
  );
});

test("raw HTML blocks pass through untouched", () => {
  const example = '<t-scope class="example">\n  <p>A *b* <t-num name="x">1</t-num></p>\n</t-scope>';
  assert.equal(blocks(`Text\n\n${example}\n\nMore`), `<p>Text</p>\n${example}\n<p>More</p>`);
  const script = '<script type="module">\n  const a = 1;\n\n  const b = 2;\n</script>';
  assert.equal(blocks(script), script);
});

test("a lone inline tag doesn't interrupt a paragraph, a block tag does", () => {
  assert.equal(blocks("one\n<t-out expr=\"x\"></t-out> two"), '<p>one\n<t-out expr="x"></t-out> two</p>');
  assert.equal(blocks("one\n<div>two</div>"), "<p>one</p>\n<div>two</div>");
});

test("fenced code, also inside a list item", () => {
  assert.equal(blocks("```js\nif (a < b) {}\n```"), '<pre><code class="language-js">if (a &lt; b) {}</code></pre>');
  assert.equal(
    blocks("- one\n- two:\n  ```html\n  <b>x</b>\n  ```\n- three"),
    '<ul>\n<li>one</li>\n<li>two:\n<pre><code class="language-html">&lt;b&gt;x&lt;/b&gt;</code></pre></li>\n<li>three</li>\n</ul>',
  );
});

test("loose lists wrap items in paragraphs", () => {
  assert.equal(blocks("1. one\n\n2. two"), "<ol>\n<li><p>one</p></li>\n<li><p>two</p></li>\n</ol>");
});

test("the sidebar groups collapse, and only the current page's group starts open", () => {
  const pages = build();
  for (const [heading, links] of NAV) {
    for (const [slug] of links) {
      const groups = [...pages[`${slug}.html`].matchAll(/<details class="nav-group"( open)?>\n<summary>([^<]+)<\/summary>/g)];
      assert.equal(groups.length, NAV.length, slug);
      assert.deepEqual(groups.filter((g) => g[1]).map((g) => g[2]), [heading], slug);
    }
  }
});
