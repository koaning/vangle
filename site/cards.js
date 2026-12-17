// Captures light and dark 16:10 preview screenshots in docs/cards/ for the
// Elements and Gallery cards. Run it with `make cards` (or pass slugs to
// recapture individual pages: `npx -y -p playwright node site/cards.js t-num`).
import { mkdirSync, readFile, readdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { extname, join, normalize, sep } from "node:path";
import { CARD_GROUPS, DOCS, NAV, ROOT } from "./build.js";

const OUT_DIR = join(DOCS, "cards");
const WIDTH = 800;
const HEIGHT = 500;
const ASPECT = WIDTH / HEIGHT;

const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".md": "text/markdown",
  ".txt": "text/plain",
  ".json": "application/json",
  ".png": "image/png",
  ".webp": "image/webp",
};

// Short text-first examples render in a narrower column so their typography
// reads comfortably at card width instead of shrinking from 700px.
const COLUMN_WIDTH = {
  "t-num": 430,
  "t-var": 450,
  "t-let": 470,
  "t-out": 450,
  "t-choice": 440,
  "t-select": 520,
  "t-text": 460,
  "t-btn": 480,
  "t-call": 580,
  "t-fetch": 500,
  "t-tag": 540,
  "t-math": 430,
  "t-scope": 480,
  "t-panel": 480,
  "t-popover": 480,
  "t-codecell": 820,
  "gallery-attention": 740,
  "gallery-projectile": 760,
  "gallery-recompute": 500,
};

// Per-page target selection or interactive staging before capture.
const RECIPES = {
  "t-slider": { exampleIndex: 1 },
  "t-slider2d": { exampleIndex: 1 },
  "t-flow": { exampleIndex: 2 },
  "t-story": { selector: ".example t-story" },
  "t-graph": { setHeight: ["t-graph", 320] },
  "t-jsxgraph": {
    css: ".example.lifeguard > p { display: none !important; }",
  },
  "t-codecell": {
    exampleIndex: 1,
    css: `
      .example t-obsplot { display: none !important; }
      .example .cm-editor { max-height: 270px !important; overflow: hidden !important; }
    `,
  },
  "t-paint": {
    exampleIndex: 1,
    async act(page) {
      const scope = page.locator(".example").nth(1);
      const canvas = scope.locator("t-paint canvas");
      const box = await canvas.boundingBox();
      if (!box) return;
      const pts = [];
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        const x = box.x + box.width * (0.14 + 0.72 * t);
        const y = box.y + box.height * (0.52 - 0.3 * Math.sin(t * Math.PI * 2.2) * (1 - 0.15 * t));
        pts.push([x, y]);
      }
      await page.mouse.move(pts[0][0], pts[0][1]);
      await page.mouse.down();
      for (const [x, y] of pts.slice(1)) await page.mouse.move(x, y);
      await page.mouse.up();
      await page.waitForTimeout(100);
    },
  },
  "t-select": {
    css: ".tangle-menu ul { max-height: 9.8rem !important; }",
    async act(page) {
      await page.locator(".example").first().locator("t-select").first().click();
      await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(60);
    },
  },
  "t-popover": {
    async act(page) {
      const trigger = page.locator(".example").first().locator('t-popover [slot="label"], t-popover').first();
      await trigger.click();
      await page.waitForTimeout(80);
    },
  },
  "t-panel": {
    css: `
      .example t-panel {
        position: relative !important;
        inset: auto !important;
        display: block !important;
        width: fit-content !important;
        margin: 0 auto 0.85rem !important;
      }
    `,
  },
  "t-debug": {
    css: ".example t-debug table { display: none !important; }",
  },
  "gallery-amdahl": {
    css: `
      .example.amdahl .caption ~ .caption,
      .example.amdahl t-obsplot ~ t-obsplot { display: none !important; }
    `,
  },
  "gallery-attention": {
    async act(page) {
      const next = page.locator('.example.attention-demo [data-go="1"]').first();
      await next.click();
      await next.click();
      await page.waitForTimeout(80);
    },
  },
  "gallery-mixture": {
    selector: '.example.mixture t-sketch[mode="view"]',
  },
  "gallery-projectile": {
    selector: "#throw t-formula-dag",
    fitFull: true,
  },
  "gallery-mcnugget": {
    setHeight: ["t-graph", 330],
  },
  "gallery-treemap": {
    setHeight: ["t-treemap", 310],
  },
};

function loadPlaywright() {
  const npxCache = join(homedir(), ".npm", "_npx");
  let cached = [];
  try {
    cached = readdirSync(npxCache).map((d) => join(npxCache, d, "node_modules", "_"));
  } catch {}
  const candidates = [
    import.meta.url,
    ...(process.env.NODE_PATH?.split(":") ?? []).filter(Boolean).map((p) => join(p, "_")),
    ...(process.env.PATH?.split(":") ?? [])
      .filter((p) => p.endsWith(`node_modules${sep}.bin`))
      .map((p) => join(p, "..")),
    ...cached,
  ];
  for (const base of candidates) {
    try {
      return createRequire(base)("playwright");
    } catch {}
  }
  throw new Error("Playwright not found. Run `make cards`.");
}

function startServer() {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      const url = new URL(req.url, "http://127.0.0.1");
      let path = normalize(join(ROOT, decodeURIComponent(url.pathname)));
      if (!path.startsWith(ROOT)) return res.writeHead(403).end();
      if (path.endsWith(sep)) path += "index.html";
      readFile(path, (err, data) => {
        if (err) return res.writeHead(404).end("Not found");
        res.writeHead(200, {
          "content-type": TYPES[extname(path)] ?? "application/octet-stream",
          "cache-control": "no-store",
        });
        res.end(data);
      });
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

async function waitForPageReady(page, slug) {
  await page.evaluate(async (slug) => {
    await document.fonts?.ready;
    const deadline = Date.now() + 15000;
    while (Date.now() < deadline) {
      const pending = [
        ...[...document.querySelectorAll("t-math")].filter((el) => !el.querySelector(".katex")),
        ...[...document.querySelectorAll("t-obsplot")].filter((el) => el.offsetParent && !el.querySelector("svg")),
        ...[...document.querySelectorAll("t-vega")].filter((el) => el.offsetParent && !el.querySelector("canvas, svg")),
        ...[...document.querySelectorAll("t-jsxgraph")].filter((el) => el.offsetParent && !el.querySelector("svg")),
        ...[...document.querySelectorAll("t-graph")].filter((el) => el.offsetParent && !el.querySelector("svg circle, svg path, svg line")),
        ...[...document.querySelectorAll("t-codecell")].filter((el) => el.offsetParent && !el.querySelector(".cm-editor")),
        ...[...document.querySelectorAll("t-treemap")].filter((el) => el.offsetParent && !el.querySelector("svg rect, [data-path]")),
        ...[...document.querySelectorAll("t-sketch")].filter((el) => el.offsetParent && !el.querySelector("canvas")),
        ...[...document.querySelectorAll("t-formula-dag")].filter((el) => el.offsetParent && !el.querySelector(".katex")),
      ];
      if (slug === "gallery-coaster-nausea" && !document.querySelector("t-obsplot svg circle")) pending.push("coasters");
      if (slug === "gallery-treemap" && !document.querySelector("t-treemap svg rect, t-treemap [data-path]")) pending.push("treemap");
      if (!pending.length) break;
      await new Promise((r) => setTimeout(r, 80));
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }, slug);
  if (slug === "t-graph" || slug === "gallery-mcnugget") await page.waitForTimeout(950);
  else if (slug === "t-flow" || slug === "gallery-mixture" || slug === "t-sketch" || slug === "t-fetch") await page.waitForTimeout(400);
  else await page.waitForTimeout(140);
}

async function pngToWebp(helperPage, pngBase64) {
  const dataUrl = await helperPage.evaluate(
    async ({ b64, width, height }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, width, height);
      return canvas.toDataURL("image/webp", 0.88);
    },
    { b64: pngBase64, width: WIDTH, height: HEIGHT },
  );
  return Buffer.from(dataUrl.replace(/^data:image\/webp;base64,/, ""), "base64");
}

async function captureSlug(context, helperPage, baseUrl, slug, mode) {
  const recipe = RECIPES[slug] ?? {};
  const colWidth = COLUMN_WIDTH[slug] ?? 680;
  const page = await context.newPage();
  try {
    await page.setViewportSize({ width: 1280, height: 2600 });
    await page.addInitScript(
      ({ mode, colWidth, extraCss, setHeight }) => {
        try {
          localStorage.setItem("theme", mode);
        } catch {}
        const inject = () => {
          document.documentElement.dataset.theme = mode;
          if (setHeight) {
            for (const el of document.querySelectorAll(setHeight[0])) {
              el.setAttribute("height", String(setHeight[1]));
            }
          }
          const style = document.createElement("style");
          style.id = "__card-stage";
          style.textContent = `
            *, *::before, *::after { caret-color: transparent !important; }
            body.docs {
              display: block !important;
              padding: 280px 240px 480px !important;
            }
            .docs-nav, .pager, details.source { display: none !important; }
            body.docs main {
              width: ${colWidth}px !important;
              max-width: ${colWidth}px !important;
              margin: 0 auto !important;
            }
            .example {
              border-color: transparent !important;
              box-shadow: none !important;
            }
            ${extraCss ?? ""}
          `;
          (document.head ?? document.documentElement).append(style);
        };
        if (document.readyState === "loading") {
          window.addEventListener("DOMContentLoaded", inject, { once: true });
        } else {
          inject();
        }
      },
      { mode, colWidth, extraCss: recipe.css ?? "", setHeight: recipe.setHeight ?? null },
    );

    await page.goto(`${baseUrl}/docs/${slug}.html`, { waitUntil: "load", timeout: 30000 });
    await waitForPageReady(page, slug);

    await page.evaluate(
      ({ selector, exampleIndex }) => {
        const target = selector
          ? document.querySelector(selector)
          : document.querySelectorAll(".example")[exampleIndex ?? 0];
        target?.scrollIntoView({ block: "center", inline: "center" });
      },
      { selector: recipe.selector ?? null, exampleIndex: recipe.exampleIndex ?? 0 },
    );

    if (recipe.act) await recipe.act(page);

    // Hide siblings outside the target without overriding internal visibility
    // rules inside the target (e.g. CodeMirror's hidden gutter sizer).
    const clip = await page.evaluate(
      ({ selector, exampleIndex, aspect, hasExtra, fitFull }) => {
        const target = selector
          ? document.querySelector(selector)
          : document.querySelectorAll(".example")[exampleIndex ?? 0];
        if (!target) throw new Error("No target element found");

        target.setAttribute("data-card-target", "");
        for (let el = target.parentElement; el && el !== document.documentElement; el = el.parentElement) {
          el.setAttribute("data-card-keep", "");
        }
        for (const el of document.querySelectorAll("body *")) {
          if (
            el === target ||
            target.contains(el) ||
            el.hasAttribute("data-card-keep") ||
            el.classList.contains("tangle-menu") ||
            el.closest(".tangle-menu")
          ) {
            continue;
          }
          el.style.setProperty("visibility", "hidden", "important");
        }

        const rects = [target.getBoundingClientRect()];
        if (hasExtra === "select") {
          for (const m of document.querySelectorAll(".tangle-menu")) rects.push(m.getBoundingClientRect());
        } else if (hasExtra === "popover") {
          for (const p of document.querySelectorAll("t-popover")) {
            const panel = p.shadowRoot?.querySelector('[part="panel"]');
            if (panel) rects.push(panel.getBoundingClientRect());
          }
        }
        const liveRects = rects.filter((r) => r.width > 0 && r.height > 0);

        const left = Math.min(...liveRects.map((r) => r.left));
        const top = Math.min(...liveRects.map((r) => r.top));
        const right = Math.max(...liveRects.map((r) => r.right));
        const bottom = Math.max(...liveRects.map((r) => r.bottom));
        const width = right - left;
        const height = bottom - top;

        const padX = 16;
        const padY = 12;
        const boxW = width + padX * 2;
        const boxH = height + padY * 2;
        const cx = left + width / 2;
        const cy = top + height / 2;

        let clipW, clipH, clipX, clipY;
        if (boxW / boxH >= aspect) {
          clipW = boxW;
          clipH = boxW / aspect;
          clipX = cx - clipW / 2;
          clipY = cy - clipH / 2;
        } else if (fitFull || boxH <= (boxW / aspect) * 1.48) {
          clipH = boxH;
          clipW = boxH * aspect;
          clipX = cx - clipW / 2;
          clipY = cy - clipH / 2;
        } else {
          clipW = boxW;
          clipH = boxW / aspect;
          clipX = cx - clipW / 2;
          clipY = top - padY;
        }

        return {
          x: Math.max(0, Math.round(clipX)),
          y: Math.max(0, Math.round(clipY)),
          width: Math.round(clipW),
          height: Math.round(clipH),
        };
      },
      {
        selector: recipe.selector ?? null,
        exampleIndex: recipe.exampleIndex ?? 0,
        aspect: ASPECT,
        hasExtra: slug === "t-select" ? "select" : slug === "t-popover" ? "popover" : null,
        fitFull: Boolean(recipe.fitFull),
      },
    );

    const png = await page.screenshot({ clip, type: "png", animations: "disabled" });
    const webp = await pngToWebp(helperPage, png.toString("base64"));
    const outPath = join(OUT_DIR, `${slug}-${mode}.webp`);
    writeFileSync(outPath, webp);
    console.log(`docs/cards/${slug}-${mode}.webp (${(webp.length / 1024).toFixed(1)} KB)`);
  } finally {
    await page.close();
  }
}

const wanted = new Set(process.argv.slice(2));
const slugs = NAV.filter(([heading]) => CARD_GROUPS.includes(heading))
  .flatMap(([, links]) => links.map(([slug]) => slug))
  .filter((slug) => !wanted.size || wanted.has(slug));

if (!slugs.length) {
  console.error("No matching card slugs.");
  process.exit(1);
}

mkdirSync(OUT_DIR, { recursive: true });
const { chromium } = loadPlaywright();
const server = await startServer();
const baseUrl = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();

try {
  const helperPage = await browser.newPage();
  for (const mode of ["light", "dark"]) {
    const context = await browser.newContext({
      colorScheme: mode,
      deviceScaleFactor: 2,
    });
    for (const slug of slugs) {
      await captureSlug(context, helperPage, baseUrl, slug, mode);
    }
    await context.close();
  }
  await helperPage.close();
} finally {
  await browser.close();
  server.close();
}
