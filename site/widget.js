// Builds the notebook widget's files from tangle.js, the Markdown converter and
// python/src/vangle/glue.js. Run it with `make build`. The outputs are
// gitignored: python/src/vangle/static/widget.js (one ES module, since anywidget
// loads a single file) and widget.css.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { bundleCss, bundleJs } from "./bundle.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const STATIC = join(ROOT, "python/src/vangle/static");

// marimo marks its theme on <body> (data-theme="light" or "dark"), not on <html>
// where tangle.css looks, so without this the widget follows the system setting
// instead of the notebook's. The values come from src/css/theme.css. Custom
// properties set on <body> reach the widget's shadow root and the popups.
export function themeCss() {
  const theme = readFileSync(join(ROOT, "src/css/theme.css"), "utf8");
  const light = theme.match(/^:root \{\n([\s\S]*?)^\}/m)?.[1];
  const dark = theme.match(/^:root\[data-theme="dark"\],\n:root\.dark \{\n([\s\S]*?)^\}/m)?.[1];
  if (!light || !dark) throw new Error("src/css/theme.css: can't find the light and dark blocks for the widget");
  return `body[data-theme="light"] {\n${light}}\n\nbody[data-theme="dark"] {\n${dark}}\n`;
}

export function widgetJs() {
  // The converter and the glue go in functions of their own, so their
  // top-level names can't clash with tangle.js's.
  const markdown = readFileSync(join(ROOT, "site/markdown.js"), "utf8").replace(/^export /gm, "");
  const glue = readFileSync(join(ROOT, "python/src/vangle/glue.js"), "utf8").replace(/^export default /m, "return ");
  return [
    "// vangle widget: built by `make build` from tangle.js, site/markdown.js and python/src/vangle/glue.js.\n",
    bundleJs(),
    `const { blocks } = (() => {\n${markdown}\nreturn { blocks };\n})();\n`,
    `const TANGLE_CSS = ${JSON.stringify(bundleCss() + "\n" + themeCss())};\n`,
    `export default (() => {\n${glue}})();\n`,
  ].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(STATIC, { recursive: true });
  writeFileSync(join(STATIC, "widget.js"), widgetJs());
  writeFileSync(join(STATIC, "widget.css"), bundleCss());
  console.log("python/src/vangle/static/widget.js, widget.css");
}
