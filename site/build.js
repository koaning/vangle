// Builds docs/*.html from docs/*.md, and the landing page index.html from
// index.md. Run it with `make docs`.
//
// The Markdown is the source of truth: it's what LLMs read (see llms.txt). The
// generated HTML is gitignored; the Pages workflow builds and publishes it.
//
// The Markdown converter itself is in site/markdown.js. The sidebar links to
// the repository in package.json.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { blocks, inline } from "./markdown.js";

export { blocks, inline };

// Each link is [slug, label], with an optional blurb for its card on the docs overview. Without
// one, the card shows the first sentence of the page's first paragraph.
export const NAV = [
  ["Guide", [
    ["index", "Overview", "Every page of the docs, at a glance."],
    ["getting-started", "Getting started", "Install vangle, write a first reactive paragraph, and see how variables and scopes work."],
    ["expressions", "Expressions &amp; formats"],
    ["charts", "Updating a chart", "Drawing your own chart, on SVG or a canvas or with a library, from the variables."],
    ["custom-elements", "Your own elements"],
    ["blogging", "Using it on a blog"],
    ["notebooks", "In a notebook", "Install vangle from PyPI and use it in marimo, with the page variables as Python attributes."],
    ["internals", "How it works inside", "Variables, recorded reads and batched redraws, shown live."],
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
    ["javascript", "JavaScript API", "Read, set and watch the variables from your own scripts."],
    ["styling", "Styling"],
    ["changelog", "Changelog"],
  ]],
];

// A card's blurb: the one in NAV, else the first sentence of the page's first paragraph. Links
// inside it are unwrapped, since the whole card is a link.
export function blurb([slug, , text], dir = DOCS) {
  if (text) return text;
  const md = readFileSync(join(dir, `${slug}.md`), "utf8");
  const para = md.split(/^# .*$/m)[1].trim().split(/\n\s*\n/)[0].replace(/\s+/g, " ");
  const sentence = para.match(/^.*?[.!?](?=\s+[A-Z`<[]|$)/)?.[0] ?? para;
  return inline(sentence).replace(/<\/?a\b[^>]*>/g, "");
}

// Groups whose cards carry light and dark preview screenshots in docs/cards/.
export const CARD_GROUPS = ["Elements", "Gallery"];

// The docs as a grid of cards, one group of NAV or all of them. Pages ask for it with a line
// <!-- cards --> or <!-- cards Gallery -->. The overview leaves itself out.
export function cards(group, prefix = "", dir = DOCS) {
  const groups = group ? NAV.filter(([heading]) => heading === group) : NAV;
  if (!groups.length) throw new Error(`<!-- cards ${group} -->: no such group in NAV`);
  return groups
    .map(([heading, links]) => {
      const items = links
        .filter(([slug]) => slug !== "index")
        .map((link) => {
          const [slug, label] = link;
          const hasShot =
            CARD_GROUPS.includes(heading) &&
            existsSync(join(dir, "cards", `${slug}-light.webp`)) &&
            existsSync(join(dir, "cards", `${slug}-dark.webp`));
          const shot = hasShot
            ? `<span class="card-shot"><img class="light" src="${prefix}cards/${slug}-light.webp" alt="" width="640" height="400" loading="lazy"><img class="dark" src="${prefix}cards/${slug}-dark.webp" alt="" width="640" height="400" loading="lazy"></span>`
            : "";
          return `<a class="card" href="${prefix}${slug}.html">${shot}<h3>${label}</h3><p>${blurb(link, dir)}</p></a>`;
        })
        .join("\n");
      const title = group ? "" : `<h2 class="cards-heading" id="${heading.toLowerCase()}">${heading}</h2>\n`;
      return `${title}<div class="cards">\n${items}\n</div>`;
    })
    .join("\n");
}

const head = (title, name, up) => `<!doctype html>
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
</head>`;

// A function, since GITHUB and GITHUB_MARK are defined further down.
const githubLink = () => `<a class="github" href="${GITHUB}" aria-label="vangle on GitHub" title="vangle on GitHub">${GITHUB_MARK}</a>`;
const toggle = '<button class="theme-toggle" type="button" data-theme-toggle aria-label="Dark mode"></button>';

// With root set, the page is the landing page at the top of the site: no sidebar, a top bar
// that links into docs/, and full-width sections.
export function page(name, md, root = false) {
  const up = root ? "" : "../";
  const docs = root ? "docs/" : "";
  const body = blocks(md)
    .replace(/(<\/h1>\n)<p>/, '$1<p class="lede">')
    .replace(/^<!-- cards(?: (\w+))? -->$/gm, (_, group) => cards(group, docs));
  const h1 = body.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1].replace(/<[^>]+>/g, "");

  if (root) {
    return `${head(h1, name, up)}
<body class="landing">
<header class="landing-top">
<a class="brand" href="index.html">vangle</a>
<nav>
<a href="docs/getting-started.html">Docs</a>
<a href="docs/index.html#gallery">Gallery</a>
${githubLink()}
${toggle}
</nav>
</header>
<main>
${body}
</main>
<script src="site/site.js"></script>
</body>
</html>
`;
  }

  const flat = NAV.flatMap(([, links]) => links);
  const at = flat.findIndex(([slug]) => slug === name);
  const link = ([slug, label], cls, hint) => `<a class="${cls}" href="${slug}.html"><small>${hint}</small>${label}</a>`;
  // Each group collapses, and only the one holding the current page starts open, so the
  // sidebar stays short.
  const current = NAV.find(([, links]) => links.some(([slug]) => slug === name))?.[0];
  const nav = NAV.map(
    ([heading, links]) =>
      `<details class="nav-group"${heading === current ? " open" : ""}>\n<summary>${heading}</summary>\n<ul>\n${links
        .map(([slug, label]) => `<li><a href="${slug}.html"${slug === name ? ' aria-current="page"' : ""}>${label}</a></li>`)
        .join("\n")}\n</ul>\n</details>`,
  ).join("\n");
  const pager = [
    at > 0 ? link(flat[at - 1], "prev", "Previous") : "",
    at >= 0 && at < flat.length - 1 ? link(flat[at + 1], "next", "Next") : "",
  ].join("");

  return `${head(`${h1} · vangle docs`, name, up)}
<body class="docs">
<nav class="docs-nav">
<div class="docs-nav-top">
<a class="brand" href="../index.html">vangle</a>
<span class="docs-nav-icons">
${githubLink()}
${toggle}
</span>
</div>
${nav}
</nav>
<main>
${body}
${pager && `<div class="pager">${pager}</div>`}
</main>
<script src="../site/site.js"></script>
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
