// ---------------------------------------------------------------------------
// Scrubbing: dragging a number literal in a <t-codecell scrub> sideways rewrites
// it in place. These find the literal under the pointer and write its new value.
// ---------------------------------------------------------------------------

// Before a minus, these make it unary: `(-3`, `= -0.5`, `x - -50`.
const UNARY_AFTER = "([{,;=:?!+-*/%<>&|^~";
const UNARY_WORDS = /\b(return|typeof|case|in|of|void|await|yield)$/;

/**
 * The number literal in `text` that the token at `at` belongs to, as
 * `{ from, to, value, decimals, floor }`, or null if it isn't a plain decimal
 * (`0x1f`, `1e5`, `1_000` and `10n` can't be written back as they were). A unary
 * minus before it is part of it. `floor` is the smallest value that can be
 * written there: 0 where a minus would make the code wrong, like `y -500` → `y --3`.
 */
export function scrubTarget(text, at) {
  let start = at;
  while (start > 0 && /[\d.]/.test(text[start - 1])) start--;
  const match = /^(?:\d+\.?\d*|\.\d+)/.exec(text.slice(start));
  if (!match) return null;
  let to = start + match[0].length;
  if (/[\w$.]/.test(text[to] ?? "") || /[\w$]/.test(text[start - 1] ?? "")) return null;
  const decimals = match[0].includes(".") ? match[0].length - match[0].indexOf(".") - 1 : 0;
  let value = Number(match[0]);
  let from = start;
  let floor = -Infinity;
  const before = text[start - 1];
  if (before === "-" && unary(text, start - 1)) {
    from--;
    value = -value;
  } else if (before === "-" || before === "+") floor = 0;
  // `-3 ** 2` is a syntax error, so a number that's raised to a power stays positive.
  if (from === start && /^\s*\*\*/.test(text.slice(to))) floor = 0;
  return { from, to, value, decimals, floor };
}

/** Is the `-` at `i` a sign rather than a subtraction? */
function unary(text, i) {
  let j = i - 1;
  while (j >= 0 && /\s/.test(text[j])) j--;
  if (j < 0) return true;
  if (text[j] === "-" && j === i - 1) return false; // `--5`: a decrement, leave it be
  return UNARY_AFTER.includes(text[j]) || UNARY_WORDS.test(text.slice(0, j + 1));
}

/** The step and the decimals to write, for a literal with `decimals`. Shift is ×10, Alt adds a decimal. */
export function scrubStep(decimals, { shift = false, alt = false } = {}) {
  const places = decimals + (alt ? 1 : 0);
  return { step: (shift ? 10 : 1) / 10 ** places, decimals: places };
}

/** `value` with `decimals`, and `0` rather than `-0`. */
export function scrubText(value, decimals) {
  const text = value.toFixed(decimals);
  return Number(text) === 0 ? text.replace("-", "") : text;
}

/** The text for `target` moved by `steps`, with the modifier keys held. */
export function scrubbed(target, steps, keys) {
  const { step, decimals } = scrubStep(target.decimals, keys);
  return scrubText(Math.max(target.floor, target.value + steps * step), decimals);
}
