// Builds docs/*.html from docs/*.md, and the landing page index.html from
// index.md. Run it with `make docs`.
//
// The Markdown is the source of truth: it's what LLMs read (see llms.txt). The
// generated HTML is gitignored; the Pages workflow builds and publishes it.
//
// The Markdown converter itself is in site/markdown.js. The sidebar links to
// the repository in package.json.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { blocks, inline } from "./markdown.js";

export { blocks, inline };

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
    ["t-slider", "<code>&lt;t-slider&gt;</code>"],
    ["t-slider2d", "<code>&lt;t-slider2d&gt;</code>"],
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
<span class="docs-nav-icons">
<a class="github" href="${GITHUB}" aria-label="vangle on GitHub" title="vangle on GitHub">${GITHUB_MARK}</a>
${root ? "" : '<button class="theme-toggle" type="button" data-theme-toggle aria-label="Dark mode"></button>\n'}</span>
</div>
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
