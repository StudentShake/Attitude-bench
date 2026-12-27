/**
 * Clips play one at a time: the one in the middle of the screen, or the one
 * under the pointer. Pressing pause stops all of them until you press play.
 * Nothing starts by itself with "reduce motion" or "save data" on.
 */
import { reduceMotion } from "./hooks.js";

const clips = new Set(); // { el, near, set }
let stopped = null; // decided on first use
let picked = null, under = null, settle = 0;

const quiet = () => reduceMotion() || !!navigator.connection?.saveData;

function choose() {
  clearTimeout(settle);
  if (stopped === null) stopped = quiet();
  const near = [...clips].filter((c) => c.near);
  let on = null;
  if (!stopped && near.length) {
    if (picked && near.includes(picked)) on = picked;
    else if (under && near.includes(under)) on = under;
    else on = near.reduce((a, b) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? a : b));
  }
  for (const c of clips) c.set(c === on);
}

/** Wait until scrolling has slowed down, so a clip that only passes by isn't downloaded. */
const chooseSoon = () => { clearTimeout(settle); settle = setTimeout(choose, 160); };

/** Join in. Returns { leave, press, over }. */
export function joinClips(el, set) {
  const me = { el, set, near: false };
  clips.add(me);
  const watch = new IntersectionObserver(([e]) => {
    me.near = e.isIntersecting;
    if (!me.near && picked === me) picked = null;
    chooseSoon();
  }, { rootMargin: "-32% 0px -32% 0px" });
  watch.observe(el);
  return {
    leave: () => { watch.disconnect(); clips.delete(me); if (picked === me) picked = null; if (under === me) under = null; },
    /** The play or pause button. */
    press: (playing) => { stopped = playing; picked = playing ? null : me; if (!playing) me.near = true; choose(); },
    over: (yes) => { under = yes ? me : under === me ? null : under; choose(); },
  };
}
