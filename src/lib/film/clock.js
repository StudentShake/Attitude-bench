/**
 * clock.js: how fast time runs, at every moment of a film.
 *
 * A lap takes an hour and a half and a film takes a minute, so time has to run fast. It never jumps. It runs at one
 * steady pace through each turn, changes pace only while the spacecraft is holding still, and when there's a long
 * wait it speeds up instead of cutting.
 */
import { clamp, ease, mix } from "./world.js";

export const HOLD = { short: 5, normal: 6.5, long: 9 }; // seconds on screen
export const INTRO = 9, OUTRO = 9;
export const turnLength = (angle, camera = 0) => clamp(Math.max(2.6 + angle / 28, 1.6 + camera / 14), 3.6, 10); // a quarter turn gets 5.8 s, and a long camera move gets more
const CLOSE = 55, WIDE = 420, RAMP = 1.1, STEP = 1 / 120; // times real speed: the most the ground can take up close, and from far away

export function makeClock(plan, travel = { holds: [], turns: [] }) {
  const segs = [], length = plan.turns.map((m, i) => turnLength(m.angle, travel.turns[i])), pace = plan.turns.map((m, i) => (m.t1 - m.t0) / length[i]);
  let s = 0; const push = (g) => { segs.push({ ...g, s0: s, s1: s + g.S }); s += g.S; };
  push({ kind: "intro", S: INTRO, v0: WIDE, v1: 24 });
  plan.jobs.forEach((j, i) => {
    const va = i ? pace[i - 1] : 24, vb = i < plan.jobs.length - 1 ? pace[i] : 24, M = j.b - j.a, S = Math.max(HOLD[j.hold] || HOLD.normal, Math.min(12, (travel.holds[i] || 0) / 8.4));
    let r = Math.min(RAMP, S / 3.2), v = (M - 0.5 * r * (va + vb)) / (S - r), lapse = null;
    if (v < 1.5) { v = 1.5; r = clamp((2 * (M - v * S)) / (va + vb - 2 * v), 0.2, S / 2); }
    if (v > CLOSE) { // too long to watch from up close: pull back, let time run, and come in again
      const L = clamp(8 + (M - CLOSE * S) / 1500, 8.5, 11), rest = M - 0.5 * r * (va + vb) - CLOSE * (S + L - r);
      if (rest > 0) lapse = { s0: S * 0.72, L, top: (2 * rest) / (L - 4.4) }; v = rest > 0 ? CLOSE : (M - 0.5 * r * (va + vb)) / (S + 0 - r);
    }
    push({ kind: "hold", job: i, S: S + (lapse ? lapse.L : 0), r, v, va, vb, a: j.a, b: j.b, lapse });
    if (i < plan.turns.length) push({ kind: "turn", turn: i, S: length[i], v: pace[i], a: plan.turns[i].t0, b: plan.turns[i].t1 });
  });
  push({ kind: "outro", S: OUTRO, v0: 24, v1: WIDE });

  const speed = (g, x) => {
    if (g.kind === "turn") return g.v;
    if (g.kind === "intro") return mix(g.v0, g.v1, ease((x - 2.6) / 4.6));
    if (g.kind === "outro") return mix(g.v0, g.v1, ease((x - 1.2) / 4));
    let v = x < g.r ? mix(g.va, g.v, ease(x / g.r)) : x > g.S - g.r ? mix(g.v, g.vb, ease((x - g.S + g.r) / g.r)) : g.v;
    if (g.lapse) { const y = (x - g.lapse.s0 - 2.2) / (g.lapse.L - 4.4); if (y > 0 && y < 1) v += g.lapse.top * Math.sin(Math.PI * y) ** 2; }
    return v;
  };
  /* add the speed up once, then read any moment off the curve */
  const n = Math.ceil(s / STEP) + 2, T = new Float64Array(n), V = new Float64Array(n);
  const seg = (x) => segs.find((g) => x < g.s1) || segs[segs.length - 1];
  for (let k = 0; k < n; k++) { const x = Math.min(s, k * STEP), g = seg(x); V[k] = speed(g, x - g.s0); if (k) T[k] = T[k - 1] + 0.5 * (V[k] + V[k - 1]) * STEP; }
  const raw = (x) => { const y = clamp(x / STEP, 0, n - 1.000001), i = Math.floor(y), f = y - i; return T[i] + STEP * (V[i] * f + 0.5 * (V[i + 1] - V[i]) * f * f); };
  /* pin every hold and turn to its exact start, so rounding never adds up */
  const marks = segs.map((g) => ({ g, t0: raw(g.s0), t1: raw(g.s1) })), first = marks[1];
  const time = (x) => {
    const y = clamp(x, 0, s), m = marks.find((q) => y < q.g.s1) || marks[marks.length - 1], w = raw(y);
    if (m.g.kind === "intro") return m.g.S && plan.jobs[0].a - (first.t0 - w);
    if (m.g.kind === "outro") return plan.jobs[plan.jobs.length - 1].b + (w - m.t0);
    return m.g.a + ((w - m.t0) * (m.g.b - m.g.a)) / (m.t1 - m.t0);
  };
  return { length: s, segs, seg, time, speed: (x) => { const g = seg(x); return speed(g, x - g.s0); } };
}
