/**
 * plan.js: finds a lap on which a list of jobs can really be done, and says when each one starts and ends.
 *
 * The orbit's height and tilt are fixed. What's free is when it goes up: that sets which way the orbit faces and
 * where the Earth is underneath. The search tries every 5 degrees, puts the first ground job at a good height in
 * its sky, waits for the next one to come around, and keeps the lap with the best light and the shortest waits.
 */
import { gmst } from "../frames.js";
import { RAD } from "../attitude.js";
import { JOBS, aimOf, angleBetween, makeTurn, modeOf, pickHint, rateAt, starDirection, turnSeconds } from "./jobs.js";
import { LOOK_AT, ORBIT, RE, SPIN, STATIONS, TARGETS, TAU, clamp, heightFrom, makeOrbit, mix, placeAt } from "./world.js";
import { dot } from "../frames.js";

export const LIMIT = 1; // degrees per second a turn may add at its fastest
export const MOST_RATE = 1.5; // and the most the spacecraft can do in all, following a target included
export const LOWEST = 10; // degrees above the horizon before a station can hear it
const WANT = { charge: 260, edge: 240, star: 120 }; // seconds of holding still, when there's room
const PASS = { photo: { from: 38, to: 32, least: 38, most: 38, on: 45 }, send: { from: 120, to: 10, least: 55, most: 265, on: 0 } }; // seconds before and after the closest moment
const BEST = { photo: 48, send: 48 }; // height in the sky at the closest moment: high enough to see, low enough to film
const LISTS = { targets: TARGETS, stations: STATIONS, stars: LOOK_AT };

export const placeOf = (job) => { const list = LISTS[JOBS[job.kind].at]; return list ? list.find((p) => p.id === job.place) || list[0] : null; };
const onGround = (job) => job.kind === "photo" || job.kind === "send";
const sunHeight = (orbit, p, t) => { const g = placeAt(orbit, p, t); return Math.asin(clamp(dot(g, orbit.sun) / RE, -1, 1)) / RAD; };

/** The ways to pass a place: going north or south, with it on the left or the right, lower or higher in its sky. */
function passes(place, dayStart, node) {
  const i = ORBIT.inc * RAD, out = [];
  for (const el of [34, 48, 62]) for (const side of [1, -1]) {
    const e = el * RAD, psi = Math.acos((RE * Math.cos(e)) / (RE + ORBIT.alt)) - e;
    const s = (Math.sin(place.lat * RAD) - side * Math.sin(psi) * Math.cos(i)) / (Math.cos(psi) * Math.sin(i));
    if (Math.abs(s) > 0.995) continue;
    for (const south of [false, true]) {
      const u = south ? Math.PI - Math.asin(s) : Math.asin(s), cu = Math.cos(u), su = Math.sin(u), cn = Math.cos(node), sn = Math.sin(node), ci = Math.cos(i), si = Math.sin(i);
      const r = [cn * cu - sn * su * ci, sn * cu + cn * su * ci, su * si], w = [sn * si, -cn * si, ci];
      const p = r.map((v, k) => v * Math.cos(psi) + side * w[k] * Math.sin(psi)); // where the place has to be
      const turn = (Math.atan2(p[1], p[0]) - place.lon * RAD - gmst(dayStart)) % TAU;
      out.push({ ms: dayStart + (((turn + TAU) % TAU) / SPIN) * 1000, node, u, el });
    }
  }
  return out;
}

/** The first good pass over a place between two times: { t, el } or null. */
function nextPass(orbit, job, from, to) {
  const p = job.place, step = 30, low = job.kind === "photo" ? 32 : 18; let a = -99, b = -99;
  for (let t = from; t <= to; t += step) {
    const e = heightFrom(orbit, p, t).el;
    if (b > a && b >= e && b > low) {
      const k = (a - e) / (2 * (a - 2 * b + e) || 1), at = t - step + clamp(k, -1, 1) * step;
      if (at >= from && (job.kind !== "photo" || sunHeight(orbit, p, at) > 14)) return { t: at, el: heightFrom(orbit, p, at).el };
    }
    a = b; b = e;
  }
  return null;
}

/** Start and end of every hold, given when the ground jobs happen and how long each turn takes. null when it doesn't fit. */
function lay(jobs, center, turns) {
  const n = jobs.length, out = new Array(n), fixed = jobs.map((_, i) => i).filter((i) => center[i] != null);
  if (!fixed.length) { let t = 0; for (let i = 0; i < n; i++) { out[i] = { a: t, b: t + WANT[jobs[i].kind] }; t = out[i].b + (turns[i] || 0); } return out; }
  for (const i of fixed) { const w = PASS[jobs[i].kind]; out[i] = { a: center[i] - w.from, b: center[i] + w.to }; }
  for (let i = fixed[0] - 1; i >= 0; i--) { const b = out[i + 1].a - turns[i]; out[i] = { a: b - WANT[jobs[i].kind], b }; }
  for (let i = fixed[fixed.length - 1] + 1; i < n; i++) { const a = out[i - 1].b + turns[i - 1]; out[i] = { a, b: a + WANT[jobs[i].kind] }; }
  for (let k = 0; k + 1 < fixed.length; k++) {
    const p = fixed[k], q = fixed[k + 1], m = q - p - 1, w = PASS[jobs[q].kind], v = PASS[jobs[p].kind];
    let spare = out[q].a - out[p].b; for (let i = p; i < q; i++) spare -= turns[i];
    if (!m) { // straight from one to the other: start sooner or hold on longer, so there's no gap
      const late = spare < 0 ? Math.max(spare, w.least - w.from) : Math.min(spare, w.most - w.from);
      out[q].a -= late; spare -= late; if (spare < -1) return null;
      out[p].b += Math.min(spare, v.on); if (spare > v.on + 1) return null;
      out[q].a = out[p].b + turns[p]; continue;
    }
    if (spare < m * 60) return null;
    let t = out[p].b; for (let i = p + 1; i < q; i++) { const a = t + turns[i - 1], b = a + spare / m; out[i] = { a, b }; t = b; }
  }
  return out;
}

/** Two ground jobs with a long wait between them: it goes back to charging, the way a real one would. */
function fillWaits(jobs, center, heights) {
  const j = [], c = [], h = [];
  jobs.forEach((job, i) => {
    j.push(job); c.push(center[i]); h.push(heights[i]);
    const next = jobs[i + 1]; if (!next || center[i] == null || center[i + 1] == null) return;
    if (center[i + 1] - center[i] > PASS[job.kind].to + PASS[job.kind].on + PASS[next.kind].most + 100) { j.push({ kind: "charge", quiet: true, place: null, dir: null, hold: "short" }); c.push(null); h.push(undefined); }
  });
  return { jobs: j, center: c, heights: h };
}

const north = (orbit, t) => Math.asin(clamp(orbit.up(t)[2], -1, 1)) / RAD;

function score(orbit, jobs, center, heights, slots) {
  let c = 0;
  jobs.forEach((j, i) => {
    if (j.kind === "photo") { const s = sunHeight(orbit, j.place, center[i]); c += s < 14 ? 60 : ((clamp(s, 14, 50) - 50) / 22) ** 2; }
    if (onGround(j)) c += ((heights[i] - BEST[j.kind]) / 22) ** 2;
    if (j.kind === "charge" && !j.quiet) for (let k = 0; k <= 4; k++) if (!orbit.lit(slots[i].a + ((slots[i].b - slots[i].a) * k) / 4)) c += 12;
    if (j.kind === "star") for (let k = 0; k <= 2; k++) { const h = dot(j.dir, orbit.up(slots[i].a + ((slots[i].b - slots[i].a) * k) / 2)); c += 14 * Math.max(0, 0.02 - h) + 14 * Math.max(0, h - 0.6); } // clear of the Earth, but not straight overhead
  });
  const first = slots[0].a, last = slots[slots.length - 1].b;
  c += (last - first) / 60 / 22; // a short film is easier to follow
  c += Math.max(0, 35 - north(orbit, first)) / 45 + Math.max(0, 5 - north(orbit, last)) / 90; // start near the top of the globe, so the camera doesn't have to roll over
  return c;
}

/**
 * @param jobs [{ kind, place }] in order; place is an id from world.js
 * @param day the date, as milliseconds at 00:00 UTC
 * @returns the orbit, the jobs with their times, and one attitude for every moment. null when nothing fits.
 */
export function makePlan(list, day) {
  const jobs = list.map((j) => ({ ...j, place: placeOf(j), dir: j.kind === "star" ? starDirection(day, placeOf(j)) : null }));
  const g = jobs.map((j, i) => (onGround(j) ? i : -1)).filter((i) => i >= 0), guess = Array(20).fill(150), lap = TAU / Math.sqrt(398600.4418 / (RE + ORBIT.alt) ** 3);
  const found = [];
  for (let deg = 0; deg < 360; deg += 5) {
    const node = deg * RAD, tries = g.length ? passes(jobs[g[0]].place, day, node) : [0, 1, 2, 3, 4, 5].map((k) => ({ ms: day + 12 * 3600e3, node, u: (k * TAU) / 6 }));
    for (const o of tries) {
      const orbit = makeOrbit(o), center = jobs.map(() => null), heights = []; let ok = true;
      if (g.length) { center[g[0]] = 0; heights[g[0]] = o.el; }
      for (let k = 1; k < g.length && ok; k++) {
        const p = g[k - 1], q = g[k]; let gap = PASS[jobs[p].kind].to + PASS[jobs[q].kind].least; for (let i = p; i < q; i++) gap += guess[i] + (i > p ? 70 : 0);
        const hit = nextPass(orbit, jobs[q], center[p] + gap, center[p] + 8 * lap);
        if (!hit) ok = false; else { center[q] = hit.t; heights[q] = hit.el; }
      }
      if (!ok) continue;
      const full = fillWaits(jobs, center, heights), slots = lay(full.jobs, full.center, guess);
      if (!slots) continue;
      const c = score(orbit, full.jobs, full.center, full.heights, slots) + (full.jobs.length - jobs.length) * 0.6;
      found.push({ ...full, c, orbit, slots });
    }
  }
  /* the best lap whose turns still fit once their real size is known */
  found.sort((a, b) => a.c - b.c);
  for (const f of found.slice(0, 40)) { const plan = settle(f.jobs, f); if (plan) return plan; }
  return null;
}

/** With the lap chosen: pick the rolls, size the turns, and repeat until the times stop moving. */
function settle(jobs, { orbit, center, slots: first, c }) {
  const n = jobs.length; let slots = first, turns = jobs.map(() => 150), chosen = jobs, rolls = null; const stretch = jobs.map(() => 1);
  for (let pass = 0; pass < 10; pass++) {
    const near = (i) => [slots[i].a - (i ? turns[i - 1] : 0), slots[i].b + (i < n - 1 ? turns[i] : 0)];
    const hinted = jobs.map((j, i) => ({ ...j, hint: pickHint(orbit, j, ...near(i)) }));
    /* the cheapest set of rolls: a big turn costs more than two small ones. Chosen while the times are still rough, then kept, or two equally good sets could swap for ever */
    if (pass < 2) {
      let paths = JOBS[jobs[0].kind].rolls.map((roll) => ({ cost: lean(orbit, hinted[0], roll, slots[0]), rolls: [roll] }));
      for (let i = 1; i < n; i++) {
        const t = (slots[i - 1].b + slots[i].a) / 2, next = [];
        for (const roll of JOBS[jobs[i].kind].rolls) {
          const Q = modeOf(orbit, { ...hinted[i], roll })(t); let pick = null;
          for (const p of paths) { const a = angleBetween(modeOf(orbit, { ...hinted[i - 1], roll: p.rolls[i - 1] })(t), Q), cost = p.cost + (a / 90) ** 2; if (!pick || cost < pick.cost) pick = { cost, rolls: [...p.rolls, roll] }; }
          next.push({ ...pick, cost: pick.cost + lean(orbit, hinted[i], roll, slots[i]) });
        }
        paths = next;
      }
      rolls = paths.reduce((a, b) => (b.cost < a.cost ? b : a)).rolls;
    }
    chosen = hinted.map((j, i) => ({ ...j, roll: rolls[i] }));
    turns = chosen.map((j, i) => (i < n - 1 ? turnSeconds(angleBetween(modeOf(orbit, j)((slots[i].b + slots[i + 1].a) / 2), modeOf(orbit, chosen[i + 1])((slots[i].b + slots[i + 1].a) / 2)), LIMIT) * stretch[i] : 0));
    const again = lay(jobs, center, turns);
    if (!again) return null;
    slots = again;
    for (let i = 0; i < n - 1; i++) { const m = makeTurn(modeOf(orbit, chosen[i]), modeOf(orbit, chosen[i + 1]), slots[i].b, slots[i + 1].a); let top = 0; for (let k = 1; k < 24; k++) top = Math.max(top, rateAt(m.at, mix(m.t0, m.t1, k / 24))); if (pass > 1) stretch[i] = clamp((stretch[i] * top) / (MOST_RATE * 0.93), 1, 3); }
  }
  const modes = chosen.map((j) => modeOf(orbit, j)), moves = [];
  for (let i = 0; i < n - 1; i++) moves.push({ ...makeTurn(modes[i], modes[i + 1], slots[i].b, slots[i + 1].a), from: i, to: i + 1 });
  const attitude = (t) => {
    for (let i = 0; i < n; i++) { if (t <= slots[i].b) return i && t < slots[i].a ? moves[i - 1].at(t) : modes[i](t); }
    return modes[n - 1](t);
  };
  return { orbit, cost: c, jobs: chosen.map((j, i) => ({ ...j, ...slots[i], center: center[i], at: modes[i] })), turns: moves, attitude };
}

/** A small push toward rolls that make sense: cells leaning to the Sun, and wings level so the spacecraft is easy to read. */
function lean(orbit, job, roll, slot) {
  const t = (slot.a + slot.b) / 2, Q = modeOf(orbit, { ...job, roll })(t);
  if (job.kind === "charge") return 0;
  return (orbit.lit(t) ? (job.kind === "edge" ? 2 : 0.3) * (1 - dot(Q[2], orbit.sun)) : 0) + (job.kind === "photo" || job.kind === "send" ? 1.5 * Math.abs(dot(Q[1], orbit.up(t))) : 0);
}
export { aimOf };
