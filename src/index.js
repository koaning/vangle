// vangle: reactive documents for static HTML, after Bret Victor's Tangle.
//
// Drop-in usage:
//   <link rel="stylesheet" href="tangle.css">
//   <script type="module" src="tangle.js"></script>
//
//   When you eat <t-num name="cookies" min="0" max="20">3</t-num> cookies,
//   you consume <t-out expr="cookies * 50"></t-out> calories.
//
// Zero dependencies. KaTeX is loaded lazily, and only if the page has a <t-math>,
// a <t-formula-dag> or math in a <t-flow> note; likewise Vega, only if it has a
// <t-vega>, Observable Plot for <t-obsplot>, d3 for <t-graph>, JSXGraph for
// <t-jsxgraph>, and CodeMirror for <t-codecell>.
// MIT license.

// The entry point of the source: `make build` bundles it, and every module it
// imports, into tangle.js. The exports below are the public API.

export { signal, computed, effect, untracked } from "./core/signals.js";
export { registerFunction, Scope, compile, scopeOf, evalWith } from "./core/scope.js";
export { formats, registerFormat, decimals, formatValue, snap } from "./core/format.js";
export { parseOptions, filterOptions } from "./core/options.js";
export { parseTex, toTex } from "./core/tex.js";
export { formulaDag } from "./core/formulas.js";
export { parseParams } from "./core/params.js";
export { configure } from "./core/load.js";
export { registerEngine } from "./core/engines.js";
import { listen } from "./core/interaction.js";
export { TangleElement } from "./core/element.js";
import { TScope } from "./elements/t-scope.js";
import { TPanel } from "./elements/t-panel.js";
import { TPopover } from "./elements/t-popover.js";
import { TPaint } from "./elements/t-paint.js";
import { TSketch } from "./elements/t-sketch.js";
import { TVar } from "./elements/t-var.js";
import { TNum } from "./elements/t-num.js";
import { TSlider } from "./elements/t-slider.js";
import { TSlider2d } from "./elements/t-slider2d.js";
import { TLet } from "./elements/t-let.js";
import { TOut } from "./elements/t-out.js";
import { TChoice } from "./elements/t-choice.js";
import { TSelect } from "./elements/t-select.js";
import { TBtn } from "./elements/t-btn.js";
import { TText } from "./elements/t-text.js";
import { TCall } from "./elements/t-call.js";
import { TFetch, buildRequest } from "./elements/t-fetch.js";
import { TCodeCell } from "./elements/t-codecell.js";
import { TDebug, inspectScope, layoutGraph } from "./elements/t-debug.js";
import { TTag } from "./elements/t-tag.js";
import { TMath } from "./elements/t-math.js";
import { TFormulaDag } from "./elements/t-formula-dag.js";
import { TFlow } from "./elements/t-flow.js";
import { TStory, TStep } from "./elements/t-story.js";
import { TVega, vegaBindings, diffRows } from "./elements/t-vega.js";
import { TObsplot, plotOptions } from "./elements/t-obsplot.js";
import { TJsxgraph } from "./elements/t-jsxgraph.js";
import { TGraph, graphData } from "./elements/t-graph.js";
import { TTreemap, treemapLayout } from "./elements/t-treemap.js";
import { TNestedTable } from "./elements/t-nested-table.js";
export { hierarchy } from "./core/tree.js";
export { tangleCall } from "./call.js";

export { buildRequest, inspectScope, layoutGraph, vegaBindings, diffRows, plotOptions, graphData, treemapLayout };

if (typeof window !== "undefined" && window.customElements) {
  listen();

  // <t-sketch> first: it keeps its children's HTML for Export, so it has to see them
  // before the elements inside them are defined and render.
  const elements = {
    "t-sketch": TSketch,
    "t-scope": TScope,
    "t-var": TVar,
    "t-num": TNum,
    "t-slider": TSlider,
    "t-slider2d": TSlider2d,
    "t-let": TLet,
    "t-out": TOut,
    "t-choice": TChoice,
    "t-select": TSelect,
    "t-btn": TBtn,
    "t-text": TText,
    "t-call": TCall,
    "t-fetch": TFetch,
    "t-codecell": TCodeCell,
    "t-debug": TDebug,
    "t-tag": TTag,
    "t-math": TMath,
    "t-formula-dag": TFormulaDag,
    "t-flow": TFlow,
    "t-story": TStory,
    "t-step": TStep,
    "t-vega": TVega,
    "t-obsplot": TObsplot,
    "t-jsxgraph": TJsxgraph,
    "t-graph": TGraph,
    "t-treemap": TTreemap,
    "t-nested-table": TNestedTable,
    "t-panel": TPanel,
    "t-popover": TPopover,
    "t-paint": TPaint,
  };
  for (const [tag, cls] of Object.entries(elements)) {
    if (!customElements.get(tag)) customElements.define(tag, cls);
  }

  // ?tangle-debug in the URL floats a <t-debug> over any page.
  if (new URLSearchParams(location.search).has("tangle-debug")) {
    const addDebug = () => {
      const panel = document.createElement("t-panel");
      panel.setAttribute("label", "Debug");
      panel.setAttribute("corner", "bottom-left");
      panel.append(document.createElement("t-debug"));
      document.body.append(panel);
    };
    if (document.body) addDebug();
    else document.addEventListener("DOMContentLoaded", addDebug);
  }
}
