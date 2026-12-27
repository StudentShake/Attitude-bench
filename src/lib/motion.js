/**
 * How the interface moves. The spacecraft never uses any of this: turns are
 * pure functions of time in director.js and scenes.js.
 *
 * Motion (motion.dev, MIT) draws the changes. Its small shell ships with the
 * page and the rest arrives once the page is idle, so the first load stays
 * light. Until then, and with "reduce motion" on (see App.jsx), changes are
 * instant.
 */
let ready = false;

/** True once the animation code is here. Before that, never start something from an invisible state. */
export const motionReady = () => ready;

export const loadMotion = () => new Promise((resolve) => {
  const go = () => import("./motionFeatures.js").then((f) => { ready = true; resolve(f.default); }, () => { /* no animation, and nothing else changes */ });
  if ("requestIdleCallback" in window) window.requestIdleCallback(go, { timeout: 2500 });
  else setTimeout(go, 900);
});

/** Fast start, soft stop. The same curve as .rise in index.css. */
export const EASE = [0.2, 0.8, 0.2, 1];

/** Three lengths, in seconds. Longer moves cover more ground. */
export const QUICK = { duration: 0.16, ease: EASE }; // a tick, a menu
export const SLIDE = { duration: 0.26, ease: EASE }; // a highlight or a block changing place
export const OPEN = { duration: 0.32, ease: EASE }; // something unfolding
export const STILL = { duration: 0 };
