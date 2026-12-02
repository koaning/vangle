// Builds docs/*.html from docs/*.md, and the landing page index.html from
// index.md. Run it with `make docs`.
//
// The Markdown is the source of truth: it's what LLMs read (see llms.txt). The
// generated HTML is gitignored; the Pages workflow builds and publishes it.
//
// The converter covers the subset the docs use, with CommonMark's rules for
// raw HTML so live examples pass through untouched:
// - ATX headings, with an optional {#id} suffix
// - paragraphs, `-` and `1.` lists (items may hold code blocks), pipe tables
// - fenced code blocks, which site.js highlights by their language-* class
// - raw HTML blocks: <script>, <style> and <pre> run to their closing tag,
//   other blocks to the next blank line
// - inline `code`, **strong**, *em*, [links](x.md) and raw inline HTML
// Links to x.md become x.html, so the Markdown pages link to each other.
//
// The sidebar links to the repository in package.json.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const NAV = [
  ["Guide", [
    ["index", "Getting started"],
    ["expressions", "Expressions &amp; formats"],
    ["charts", "Updating a chart"],
    ["custom-elements", "Your own elements"],
    ["blogging", "Using it on a blog"],
    ["internals", "How it works inside"],
  ]],
  ["Elements", [
    ["t-num", "<code>&lt;t-num&gt;</code>"],
    ["t-var", "<code>&lt;t-var&gt;</code>"],
    ["t-let", "<code>&lt;t-let&gt;</code>"],
    ["t-out", "<code>&lt;t-out&gt;</code>"],
    ["t-choice", "<code>&lt;t-choice&gt;</code>"],
    ["t-select", "<code>&lt;t-select&gt;</code>"],
    ["t-text", "<code>&lt;t-text&gt;</code>"],
    ["t-btn", "<code>&lt;t-btn&gt;</code>"],
    ["t-call", "<code>&lt;t-call&gt;</code>"],
    ["t-fetch", "<code>&lt;t-fetch&gt;</code>"],
    ["t-codecell", "<code>&lt;t-codecell&gt;</code>"],
    ["t-tag", "<code>&lt;t-tag&gt;</code>"],
    ["t-math", "<code>&lt;t-math&gt;</code>"],
    ["t-formula-dag", "<code>&lt;t-formula-dag&gt;</code>"],
    ["t-flow", "<code>&lt;t-flow&gt;</code>"],
    ["t-story", "<code>&lt;t-story&gt;</code>"],
    ["t-vega", "<code>&lt;t-vega&gt;</code>"],
    ["t-obsplot", "<code>&lt;t-obsplot&gt;</code>"],
    ["t-jsxgraph", "<code>&lt;t-jsxgraph&gt;</code>"],
    ["t-graph", "<code>&lt;t-graph&gt;</code>"],
    ["t-treemap", "<code>&lt;t-treemap&gt;</code>"],
    ["t-nested-table", "<code>&lt;t-nested-table&gt;</code>"],
    ["t-paint", "<code>&lt;t-paint&gt;</code>"],
    ["t-sketch", "<code>&lt;t-sketch&gt;</code>"],
    ["t-scope", "<code>&lt;t-scope&gt;</code>"],
    ["t-panel", "<code>&lt;t-panel&gt;</code>"],
    ["t-popover", "<code>&lt;t-popover&gt;</code>"],
    ["t-debug", "<code>&lt;t-debug&gt;</code>"],
  ]],
  ["Gallery", [
    ["gallery-matrix", "Matrix transformations"],
    ["gallery-amdahl", "Amdahl's law"],
    ["gallery-winners-curse", "The winner's curse"],
    ["gallery-darts", "Throwing darts at a drawing"],
    ["gallery-mixture", "A Gaussian mixture as a DAG"],
    ["gallery-recompute", "What recomputes"],
    ["gallery-bezier", "Bézier curves"],
    ["gallery-coaster-nausea", "Coaster nausea"],
    ["gallery-attention", "Attention"],
    ["gallery-projectile", "Projectile motion with wind"],
    ["gallery-mcnugget", "McNugget numbers"],
    ["gallery-treemap", "The project as a treemap"],
  ]],
  ["Reference", [
    ["javascript", "JavaScript API"],
    ["styling", "Styling"],
    ["changelog", "Changelog"],
  ]],
];

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

const ATTR = String.raw`\s+[A-Za-z_:][\w.:-]*(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>\x60]+))?`;
const OPEN_TAG = String.raw`<[A-Za-z][\w-]*(?:${ATTR})*\s*\/?>`;
const CLOSE_TAG = String.raw`<\/[A-Za-z][\w-]*\s*>`;
const INLINE_HTML = new RegExp(String.raw`<!--[\s\S]*?-->|${OPEN_TAG}|${CLOSE_TAG}`, "g");

// CommonMark HTML blocks: type 1 ends at its closing tag, type 6 (block-level
// tag names) at a blank line and may interrupt a paragraph, and type 7 (a line
// that is a single tag, such as <t-scope>) at a blank line but may not.
const RAW_UNTIL_CLOSE = /^ {0,3}<(script|pre|style|textarea)(?=[\s>]|$)/i;
const RAW_BLOCK_TAG = /^ {0,3}<\/?(?:address|article|aside|blockquote|details|dialog|div|dl|fieldset|figcaption|figure|footer|form|h[1-6]|header|hr|li|main|nav|ol|p|section|summary|table|tbody|td|tfoot|th|thead|tr|ul)(?=[\s/>]|$)/i;
const RAW_LONE_TAG = new RegExp(String.raw`^ {0,3}(?:${OPEN_TAG}|${CLOSE_TAG})\s*$`);

const HEADING = /^ {0,3}(#{1,6})\s+(.*?)(?:\s+\{#([\w-]+)\})?\s*$/;
const FENCE = /^( {0,3})(`{3,}|~{3,})\s*([\w-]*)\s*$/;
const ITEM = /^( {0,3})([-*]|\d+\.)( +|$)/;
const TABLE_RULE = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

function href(url) {
  return /^[a-z][\w+.-]*:|^\//i.test(url) ? url : url.replace(/\.md(?=$|[#?])/, ".html");
}

export function inline(src) {
  const stash = [];
  const keep = (html) => `\0${stash.push(html) - 1}\0`;
  let s = src
    .replace(/(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g, (_, ticks, code) => keep(`<code>${esc(code.replace(/^ (.*) $/s, "$1"))}</code>`))
    .replace(INLINE_HTML, keep)
    .replace(/&(?:#\d+|#x[\da-f]+|\w+);/gi, keep)
    .replace(/\\([!-/:-@[-`{-~])/g, (_, c) => keep(esc(c)));
  s = esc(s)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, text, url) => `<a href="${href(url)}">${text}</a>`)
    .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(?=[^\s*])([\s\S]*?[^\s*])\*/g, "<em>$1</em>");
  return s.replace(/\0(\d+)\0/g, (_, i) => stash[i]);
}

function cells(row) {
  return row.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => inline(c.trim()));
}

function table(lines) {
  const [head, , ...rows] = lines;
  const tr = (row, tag) => `<tr>${cells(row).map((c) => `<${tag}>${c}</${tag}>`).join("")}</tr>`;
  return [
    "<table>",
    `<thead>${tr(head, "th")}</thead>`,
    "<tbody>",
    ...rows.map((row) => tr(row, "td")),
    "</tbody>",
    "</table>",
  ].join("\n");
}

function list(lines, i) {
  const ordered = /\d/.test(lines[i].match(ITEM)[2]);
  const items = [];
  let tight = true;
  let blank = false;
  for (; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(ITEM);
    if (m && (!items.length || m[1].length < items.at(-1).indent)) {
      if (blank && items.length) tight = false;
      items.push({ indent: m[0].length, lines: [line.slice(m[0].length)] });
    } else if (!line.trim()) {
      items.at(-1).lines.push("");
    } else if (line.match(/^ */)[0].length >= items.at(-1).indent) {
      if (blank) tight = false;
      items.at(-1).lines.push(line.slice(items.at(-1).indent));
    } else if (!blank && !blockStart(line)) {
      items.at(-1).lines.push(line.trim()); // lazy continuation of a paragraph
    } else break;
    blank = !line.trim();
  }
  const tag = ordered ? "ol" : "ul";
  const html = items.map((item) => `<li>${blocks(item.lines.join("\n").trimEnd(), tight)}</li>`);
  return [`<${tag}>\n${html.join("\n")}\n</${tag}>`, i];
}

function blockStart(line) {
  return HEADING.test(line) || FENCE.test(line) || ITEM.test(line) || RAW_UNTIL_CLOSE.test(line) || RAW_BLOCK_TAG.test(line);
}

// Converts Markdown to HTML. In a tight list item, paragraphs aren't wrapped.
export function blocks(src, tight = false) {
  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    let m;
    if (!line.trim()) {
      i++;
    } else if ((m = line.match(FENCE))) {
      const end = new RegExp(String.raw`^ {0,3}${m[2][0]}{${m[2].length},}\s*$`);
      const code = [];
      for (i++; i < lines.length && !end.test(lines[i]); i++) {
        code.push(lines[i].replace(new RegExp(`^ {0,${m[1].length}}`), ""));
      }
      i++;
      const lang = m[3] ? ` class="language-${m[3]}"` : "";
      out.push(`<pre><code${lang}>${esc(code.join("\n"))}</code></pre>`);
    } else if ((m = line.match(HEADING))) {
      const n = m[1].length;
      out.push(`<h${n}${m[3] ? ` id="${m[3]}"` : ""}>${inline(m[2])}</h${n}>`);
      i++;
    } else if ((m = line.match(RAW_UNTIL_CLOSE))) {
      const close = new RegExp(`</${m[1]}>`, "i");
      const start = i;
      while (i < lines.length && !close.test(lines[i])) i++;
      out.push(lines.slice(start, ++i).join("\n"));
    } else if (RAW_BLOCK_TAG.test(line) || RAW_LONE_TAG.test(line) || line.startsWith("<!--")) {
      const start = i;
      while (i < lines.length && lines[i].trim()) i++;
      out.push(lines.slice(start, i).join("\n"));
    } else if (line.includes("|") && TABLE_RULE.test(lines[i + 1] ?? "")) {
      const start = i;
      while (i < lines.length && lines[i].includes("|")) i++;
      out.push(table(lines.slice(start, i)));
    } else if (ITEM.test(line)) {
      let html;
      [html, i] = list(lines, i);
      out.push(html);
    } else {
      const text = [];
      while (i < lines.length && lines[i].trim() && (!text.length || !blockStart(lines[i]))) text.push(lines[i++].trim());
      const html = inline(text.join("\n"));
      out.push(tight ? html : `<p>${html}</p>`);
    }
  }
  return out.join("\n");
}

// With root set, the page is the landing page at the top of the site, which
// links into docs/ and isn't part of the nav. Its top bar has the theme toggle.
export function page(name, md, root = false) {
  const body = blocks(md).replace(/(<\/h1>\n)<p>/, '$1<p class="lede">');
  const h1 = body.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1].replace(/<[^>]+>/g, "");
  const title = root ? h1 : `${h1} · vangle docs`;
  const up = root ? "" : "../";
  const docs = root ? "docs/" : "";
  const flat = NAV.flatMap(([, links]) => links);
  const at = root ? -1 : flat.findIndex(([slug]) => slug === name);
  const link = ([slug, label], cls, hint) => `<a class="${cls}" href="${slug}.html"><small>${hint}</small>${label}</a>`;
  // Each group collapses, and only the one holding the current page starts open
  // (the first group on the landing page), so the sidebar stays short.
  const current = root ? NAV[0][0] : NAV.find(([, links]) => links.some(([slug]) => slug === name))?.[0];
  const nav = NAV.map(
    ([heading, links]) =>
      `<details class="nav-group"${heading === current ? " open" : ""}>\n<summary>${heading}</summary>\n<ul>\n${links
        .map(([slug, label]) => `<li><a href="${docs}${slug}.html"${slug === name && !root ? ' aria-current="page"' : ""}>${label}</a></li>`)
        .join("\n")}\n</ul>\n</details>`,
  ).join("\n");
  const pager = [
    at > 0 ? link(flat[at - 1], "prev", "Previous") : "",
    at >= 0 && at < flat.length - 1 ? link(flat[at + 1], "next", "Next") : "",
  ].join("");

  return `<!doctype html>
<!-- Generated from ${name}.md by site/build.js. Edit the Markdown, then run \`make docs\`. -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<script>try { const t = localStorage.getItem("theme"); if (t) document.documentElement.dataset.theme = t; } catch {}</script>
<link rel="alternate" type="text/markdown" href="${name}.md">
<link rel="icon" href="${up}site/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${up}tangle.css">
<link rel="stylesheet" href="${up}site/site.css">
<script type="module" src="${up}tangle.js"></script>
</head>
<body class="docs">
<nav class="docs-nav">
<div class="docs-nav-top">
<a class="brand" href="${up}index.html">vangle</a>
${root ? "" : '<button class="theme-toggle" type="button" data-theme-toggle aria-label="Dark mode"></button>\n'}</div>
<a class="github" href="${GITHUB}">${GITHUB_MARK}<span>View on GitHub</span></a>
${nav}
</nav>
<main>
${body}
${pager && `<div class="pager">${pager}</div>`}
</main>
<script src="${up}site/site.js"></script>
</body>
</html>
`;
}

export const DOCS = join(dirname(fileURLToPath(import.meta.url)), "../docs");
export const ROOT = join(DOCS, "..");
const GITHUB = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).repository.url.replace(/^git\+|\.git$/g, "");
// GitHub's mark, from its logo guidelines.
const GITHUB_MARK = `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>`;

// Returns { "name.html": html } for every Markdown page in dir. The landing
// page is built separately, by landing().
export function build(dir = DOCS) {
  const pages = {};
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".md")).sort()) {
    const name = basename(file, ".md");
    pages[`${name}.html`] = page(name, readFileSync(join(dir, file), "utf8"));
  }
  return pages;
}

export function landing(dir = ROOT) {
  return page("index", readFileSync(join(dir, "index.md"), "utf8"), true);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [file, html] of Object.entries(build())) {
    writeFileSync(join(DOCS, file), html);
    console.log(`docs/${file}`);
  }
  writeFileSync(join(ROOT, "index.html"), landing());
  console.log("index.html");
}
