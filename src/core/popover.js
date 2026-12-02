// A popover attached to a trigger: hover or focus the trigger to peek at it,
// click to pin it open. A peeking popover stays open while the pointer is on
// the trigger or on the popover, with a short grace period for the gap
// between them, so the reader can move into it to select text or follow a link.
// A pinned one stays open while the reader works elsewhere on the page (drags a
// number, say) and closes on Esc, on its × or on another click of the trigger.
// Pressing anywhere inside a peeking popover pins it, so dragging a <t-num> in
// it doesn't close it halfway. On a touch screen there's no hover: a tap pins.
//
// The popover lives in the top layer (the Popover API, popover="manual"), so
// it never moves the page, and it stays where it is in the DOM, so live
// elements inside it keep their scope.

const PEEK_DELAY = 100; // ms on the trigger before a peek opens
const GRACE = 250; // ms to get from the trigger to the popover, or back
const GAP = 6; // px between the trigger and the popover
const MARGIN = 8; // px the popover keeps from the window's edges

const OPPOSITE = { top: "bottom", bottom: "top", left: "right", right: "left" };

/**
 * Where a popover of `size` goes next to `anchor` (a DOMRect-like box) in a
 * `view` of { width, height }: on `side`, or the opposite side if it fits
 * better there, centered on the anchor and kept inside the view across.
 * Returns viewport coordinates { left, top, side }.
 */
export function placePanel(anchor, size, view, side = "bottom", { gap = GAP, margin = MARGIN } = {}) {
  if (!(side in OPPOSITE)) side = "bottom";
  const room = {
    top: anchor.top - gap - margin,
    bottom: view.height - anchor.bottom - gap - margin,
    left: anchor.left - gap - margin,
    right: view.width - anchor.right - gap - margin,
  };
  const vertical = (s) => s === "top" || s === "bottom";
  const need = vertical(side) ? size.height : size.width;
  if (room[side] < need && room[OPPOSITE[side]] > room[side]) side = OPPOSITE[side];
  const across = (start, length, total) => Math.max(margin, Math.min(start, total - length - margin));
  if (vertical(side)) {
    const left = across(anchor.left + (anchor.right - anchor.left) / 2 - size.width / 2, size.width, view.width);
    const top = side === "bottom" ? anchor.bottom + gap : anchor.top - gap - size.height;
    return { left, top, side };
  }
  const top = across(anchor.top + (anchor.bottom - anchor.top) / 2 - size.height / 2, size.height, view.height);
  const left = side === "right" ? anchor.right + gap : anchor.left - gap - size.width;
  return { left, top, side };
}

/** Whether `node` is `container` or inside it, looking through slots and shadow roots. */
function within(container, node) {
  for (; node; node = node.assignedSlot ?? node.parentNode ?? node.host) {
    if (node === container) return true;
  }
  return false;
}

/** The focused element, inside shadow roots too. */
function focused() {
  let el = document.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return el;
}

// The open popovers, newest last: Esc closes the newest.
const openPopovers = [];
let escListening = false;

function onEscape(event) {
  if (event.key !== "Escape" || event.defaultPrevented || !openPopovers.length) return;
  event.preventDefault();
  openPopovers.at(-1).close({ refocus: true });
}

/**
 * Wires `panel` up as the popover of `trigger`. `close` is an optional button
 * inside the panel that closes it. `onState(state)` hears "closed", "peek" or
 * "pinned". Returns { open(pinned), close(), state, destroy() }.
 */
export function attachPopover(trigger, panel, { side = "bottom", close: closeButton = null, onState = () => {} } = {}) {
  const native = typeof panel.showPopover === "function";
  if (native) panel.popover = "manual";
  else panel.hidden = true;

  let state = "closed";
  let openTimer = 0;
  let closeTimer = 0;
  let frame = 0;
  const cancel = () => {
    clearTimeout(openTimer);
    clearTimeout(closeTimer);
  };

  const place = () => {
    frame = 0;
    if (state === "closed") return;
    const view = { width: document.documentElement.clientWidth, height: window.innerHeight };
    const size = { width: panel.offsetWidth, height: panel.offsetHeight };
    const at = placePanel(trigger.getBoundingClientRect(), size, view, side);
    panel.style.left = `${at.left}px`;
    panel.style.top = `${at.top}px`;
    panel.dataset.side = at.side;
  };
  const replace = () => (frame ||= requestAnimationFrame(place));
  // Live content can change the popover's size, so it's placed again when it does.
  const resized = typeof ResizeObserver === "function" ? new ResizeObserver(replace) : null;

  function setState(next) {
    if (next === state) return;
    const was = state;
    state = next;
    panel.classList.toggle("is-pinned", next === "pinned");
    trigger.setAttribute("aria-expanded", String(next !== "closed"));
    if (was === "closed") {
      if (native) panel.showPopover();
      else panel.hidden = false;
      openPopovers.push(api);
      if (!escListening) {
        document.addEventListener("keydown", onEscape);
        escListening = true;
      }
      window.addEventListener("scroll", replace, { capture: true, passive: true });
      window.addEventListener("resize", replace);
      resized?.observe(panel);
      place();
    } else if (next === "closed") {
      if (native) panel.hidePopover();
      else panel.hidden = true;
      openPopovers.splice(openPopovers.indexOf(api), 1);
      window.removeEventListener("scroll", replace, { capture: true });
      window.removeEventListener("resize", replace);
      resized?.disconnect();
    }
    onState(next);
  }

  const peek = () => {
    cancel();
    if (state === "closed") setState("peek");
  };
  const leave = () => {
    clearTimeout(openTimer);
    if (state !== "peek") return;
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => state === "peek" && setState("closed"), GRACE);
  };

  const listeners = [
    [trigger, "pointerenter", (event) => {
      if (event.pointerType === "touch") return;
      clearTimeout(closeTimer);
      if (state === "closed") openTimer = setTimeout(peek, PEEK_DELAY);
    }],
    [trigger, "pointerleave", leave],
    [panel, "pointerenter", () => clearTimeout(closeTimer)],
    [panel, "pointerleave", leave],
    [panel, "pointerdown", () => state === "peek" && setState("pinned")],
    [trigger, "click", (event) => {
      cancel();
      if (state === "pinned") setState("closed");
      else setState("pinned");
      event.preventDefault();
    }],
    [trigger, "keydown", (event) => {
      // A <button> clicks itself on Enter and Space; anything else is told to.
      if ((event.key === "Enter" || event.key === " ") && trigger.localName !== "button") {
        event.preventDefault();
        trigger.click();
      }
    }],
    // Keyboard focus peeks, like hover does. A mouse click focuses too, but then the click pins.
    [trigger, "focus", () => trigger.matches(":focus-visible") && peek()],
    [trigger, "blur", (event) => {
      if (state === "peek" && !within(panel, event.relatedTarget)) setState("closed");
    }],
    // Tabbing on out of a peeking popover closes it too.
    [panel, "focusout", (event) => {
      const to = event.relatedTarget;
      if (state === "peek" && to && !within(panel, to) && !within(trigger, to)) setState("closed");
    }],
  ];
  if (closeButton) {
    listeners.push([closeButton, "click", () => api.close({ refocus: true })]);
  }
  for (const [el, type, fn] of listeners) el.addEventListener(type, fn);

  const api = {
    get state() {
      return state;
    },
    open(pinned = false) {
      cancel();
      setState(pinned ? "pinned" : "peek");
    },
    close({ refocus = false } = {}) {
      cancel();
      const inside = within(panel, focused()) || within(trigger, focused());
      setState("closed");
      if (refocus && inside) trigger.focus({ preventScroll: true });
    },
    destroy() {
      api.close();
      cancelAnimationFrame(frame);
      for (const [el, type, fn] of listeners) el.removeEventListener(type, fn);
      trigger.removeAttribute("aria-expanded");
    },
  };
  return api;
}
