// The anywidget side of vangle.VangleWidget. site/widget.js bundles this file after
// tangle.js and the Markdown converter (blocks), so those names are in scope.
//
// The widget renders its Markdown inside its own <t-scope>, then syncs each
// exposed variable with the trait of the same name: page changes go to Python
// (during a drag too, at most once per throttle_ms), and Python changes set the
// page variable and come back once, so notebook cells that read it rerun. Everything goes through the Scope object, never this module's
// own signals, because the page's elements may come from another copy of
// tangle.js (a re-imported module) that registered the custom elements first.

// Custom properties defined on :root reach into a shadow root, and the editor
// and menu popups are appended to document.body, so the document needs the
// styles too, not only the widget's shadow root (which gets them via _css).
function addDocumentCss() {
  if (document.getElementById("vangle-widget-css")) return;
  const style = document.createElement("style");
  style.id = "vangle-widget-css";
  style.textContent = TANGLE_CSS;
  document.head.append(style);
}

// KaTeX's stylesheet goes in the document head (that's where its fonts must be
// declared), but its other rules don't reach into a shadow root, so formulas
// need a copy next to them too.
function katexCss(markdown) {
  if (!/<t-(math|formula-dag)\b/.test(markdown)) return [];
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = config.katexCssUrl;
  return [link];
}

// Scripts set with innerHTML don't run, so the widget runs the page's own
// <script> and <script type="module"> blocks. Each gets `scope`, the widget's
// scope, and `root`, the element that holds the page; they can't import.
const AsyncFunction = (async () => {}).constructor;
function runScripts(root, scope) {
  for (const script of root.querySelectorAll("script")) {
    const type = script.type.trim().toLowerCase();
    if (type && type !== "module" && type !== "text/javascript") continue; // e.g. a text/plain spec
    if (/^\s*import\b/m.test(script.text)) {
      console.error("vangle: a script in a widget can't import. It gets `scope` and `root` instead.", script);
      continue;
    }
    try {
      new AsyncFunction("scope", "root", script.text)(scope, root).catch((e) => console.error("vangle:", e));
    } catch (e) {
      console.error("vangle:", e);
    }
  }
}

const json = (v) => {
  try {
    return JSON.stringify(v);
  } catch {
    return undefined;
  }
};

// Calls send() at once, then at most once per ms() milliseconds while calls
// keep coming, with a trailing call so the last value always arrives. ms is a
// function, so a new throttle_ms from Python applies to the next wait.
function throttle(ms, send) {
  let timer = null;
  let again = false;
  const fire = () => {
    again = false;
    send();
    timer = setTimeout(() => {
      timer = null;
      if (again) fire();
    }, ms());
  };
  const call = () => (timer ? (again = true) : fire());
  call.cancel = () => clearTimeout(timer);
  return call;
}

function mount(model, el) {
  const host = document.createElement("t-scope");
  host.className = "vangle-widget";
  const scope = host.scope;
  const names = model.get("expose");
  const isFormula = (name) => scope.slots.get(name)?.def.peek()?.constructor?.name === "Formula";

  // Values Python already holds win over the page's starting values, so a second
  // view of the same widget, or VangleWidget(..., w=10), shows them.
  for (const name of names) {
    const v = model.get(name);
    if (v === null || v === undefined) continue;
    scope.set(name, v);
    scope.slot(name).initialized = true;
  }
  const markdown = model.get("markdown");
  host.innerHTML = blocks(markdown);
  el.replaceChildren(...katexCss(markdown), host);
  runScripts(host, scope);

  const out = {};
  const push = throttle(() => model.get("throttle_ms"), () => {
    for (const [name, v] of Object.entries(out)) model.set(name, v);
    for (const name in out) delete out[name];
    model.save_changes();
  });

  const stops = names.map((name) =>
    scope.effect(() => {
      let v;
      try {
        v = scope.get(name);
      } catch {
        return; // a formula with an error: keep Python's last good value
      }
      const text = json(v);
      if (v === undefined || text === undefined) return;
      if (text === json(model.get(name)) && !(name in out)) return;
      out[name] = JSON.parse(text);
      push();
    }),
  );

  const fromPython = names.map((name) => {
    const handler = () => {
      const v = model.get(name);
      const current = scope.peek(name);
      if (json(v) === json(current)) return;
      if (isFormula(name)) {
        console.warn(`vangle: "${name}" is a formula in the page, so Python can't set it.`);
        out[name] = current;
        push();
        return;
      }
      scope.set(name, v);
      // marimo reruns cells only for changes that come from the page, so send
      // the new value back once, with _rev bumped so it always counts as a change.
      out[name] = v;
      out._rev = (model.get("_rev") ?? 0) + 1;
      push();
    };
    model.on(`change:${name}`, handler);
    return () => model.off(`change:${name}`, handler);
  });

  const check = setTimeout(() => {
    for (const name of names) {
      if (scope.peek(name) === undefined) {
        console.warn(`vangle: no element or script in the page sets "${name}", so it stays None in Python.`);
      }
    }
  }, 2000);

  return () => {
    clearTimeout(check);
    push.cancel();
    stops.forEach((stop) => stop());
    fromPython.forEach((off) => off());
  };
}

function render({ model, el }) {
  addDocumentCss();
  let unmount = mount(model, el);
  const remount = () => {
    unmount();
    unmount = mount(model, el);
  };
  model.on("change:markdown", remount);
  return () => {
    model.off("change:markdown", remount);
    unmount();
  };
}

export default { render };
