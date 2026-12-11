// ---------------------------------------------------------------------------
// Glides: values that ease from where they are to where they're going, over a
// fixed time. The target may move while they do (the pointer is still down and
// dragging), and the glide bends toward it, landing on it when the time is up.
// ---------------------------------------------------------------------------

export const reducedMotion = () => Boolean(globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

/** Cubic ease-in-out: slow to leave, slow to arrive. */
export function easeInOut(u) {
  return u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
}

/**
 * The curve of a CSS cubic-bezier(x1, y1, x2, y2): time in, progress out. A y outside
 * 0 to 1 overshoots. x(t) is solved for t by Newton's method, with bisection as a fallback.
 */
export function cubicBezier(x1, y1, x2, y2) {
  const at = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  const slope = (a, b, t) => 3 * a * (1 - t) ** 2 + 6 * (b - a) * t * (1 - t) + 3 * (1 - b) * t * t;
  return (u) => {
    if (u <= 0 || u >= 1) return u <= 0 ? 0 : 1;
    let t = u;
    for (let i = 0; i < 8; i++) {
      const dx = at(x1, x2, t) - u;
      const d = slope(x1, x2, t);
      if (Math.abs(dx) < 1e-6) return at(y1, y2, t);
      if (Math.abs(d) < 1e-6) break;
      t -= dx / d;
    }
    let lo = 0;
    let hi = 1;
    t = u;
    for (let i = 0; i < 40; i++) {
      if (at(x1, x2, t) < u) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return at(y1, y2, t);
  };
}

// The named easings. ease-in-out is the default. ease and linear are CSS's own;
// ease-out-back runs a little past the target and comes back.
export const EASINGS = {
  "ease-in-out": easeInOut,
  "ease-in": (u) => u * u * u,
  "ease-out": (u) => 1 - (1 - u) ** 3,
  "ease-out-back": cubicBezier(0.34, 1.56, 0.64, 1),
  ease: cubicBezier(0.25, 0.1, 0.25, 1),
  linear: (u) => u,
};

/** The easing a name or "cubic-bezier(a, b, c, d)" stands for, or null if it's neither. */
export function parseEasing(text) {
  const name = String(text ?? "").trim().toLowerCase();
  if (EASINGS[name]) return EASINGS[name];
  const m = name.match(/^cubic-bezier\(([^)]*)\)$/);
  const args = m?.[1].split(",").map(Number);
  if (args?.length !== 4 || !args.every(Number.isFinite)) return null;
  if (args[0] < 0 || args[0] > 1 || args[2] < 0 || args[2] > 1) return null;
  return cubicBezier(...args);
}

/** Where a glide from `from` toward `target` is after `elapsed` of `duration` milliseconds. */
export function glideAt(from, target, elapsed, duration, ease = easeInOut) {
  if (!(duration > 0) || elapsed >= duration) return target;
  return from + (target - from) * ease(Math.max(0, elapsed) / duration);
}

/**
 * Glide the numbers in `from` toward those in `to`, calling `frame(values)` on every
 * animation frame and `done()` once they land, along the curve `ease`. Returns `{ retarget(to), cancel() }`.
 * A duration of 0, or a reader who asked for less motion, lands at once.
 */
export function startGlide({ from, to, duration, ease = easeInOut, frame, done }) {
  let target = to;
  let raf = 0;
  if (!(duration > 0) || reducedMotion()) {
    frame(target);
    done?.();
    return { retarget() {}, cancel() {} };
  }
  const start = performance.now();
  const tick = (now) => {
    const elapsed = now - start;
    frame(from.map((f, i) => glideAt(f, target[i], elapsed, duration, ease)));
    if (elapsed >= duration) {
      raf = 0;
      done?.();
    } else {
      raf = requestAnimationFrame(tick);
    }
  };
  raf = requestAnimationFrame(tick);
  return {
    retarget(next) {
      target = next;
    },
    cancel() {
      cancelAnimationFrame(raf);
      raf = 0;
    },
  };
}
