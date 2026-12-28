/**
 * camera.js: a camera that finds its own way.
 *
 * Up close it stays level with the horizon and stays with the spacecraft. Each job tries many places to stand and
 * scores them: the target in view, the sunlit side showing, the ground under the words kept dark, and not far from
 * where the camera already was. It flies between them while the spacecraft turns, so every turn is on screen from
 * start to finish. There are no cuts.
 */
import { cross, dot, unit } from "../frames.js";
import { RAD } from "../attitude.js";
import { aimOf } from "./jobs.js";
import { RE, add, clamp, ease, len, mix, placeAt, scale, spin } from "./world.js";

export const LENS = { fov: 32, aspect: 16 / 9 }; // degrees from top to bottom
const TAN = Math.tan((LENS.fov / 2) * RAD);
export const NEAR = { charge: 2.8, photo: 3.35, send: 3.35, edge: 2.7, star: 3.1, turn: 0.4, far: 17 }; // meters from the spacecraft. From far away it's drawn bigger than life, or it would be a dot
const WIDE = 46000, EARTH = [0.36, -0.03], MIDDLE = { charge: [0.3, 0.06], photo: [0.3, 0.36], send: [0.3, 0.36], edge: [0.3, 0.08], star: [0.32, -0.12] };

const ray = (ax, ay) => unit([ax * TAN * LENS.aspect, ay * TAN, -1]);
/** Hold the camera level (its right-hand side square to `up`) with the line `f` landing at `at` on screen. */
export function level(f, up, at) {
  const a = ray(at[0], at[1]), af = -a[2], s = dot(f, up), M = Math.hypot(a[1], af);
  const p = Math.asin(clamp(s / M, -1, 1)) - Math.atan2(a[1], af), cp = Math.cos(p), sp = Math.sin(p), k = af * cp - a[1] * sp;
  const fh = add(f, up, -s), h = unit(add(scale(fh, k), cross(fh, up), -a[0]));
  const right = cross(h, up), top = add(scale(up, cp), h, -sp), back = scale(add(scale(h, cp), up, sp), -1);
  return { right, top, back };
}
/** Where a direction lands on screen: [-1, 1] across and up. null when it's behind the camera. */
export function onScreen(cam, v) {
  const z = -dot(v, cam.back); if (z <= 1e-6) return null;
  return [dot(v, cam.right) / z / TAN / LENS.aspect, dot(v, cam.top) / z / TAN];
}
const world = (cam, a) => add(add(scale(cam.right, a[0]), cam.top, a[1]), cam.back, a[2]);

/* camera attitudes as quaternions, to blend the far views */
const toQ = (c) => {
  const m = [c.right, c.top, c.back], t = m[0][0] + m[1][1] + m[2][2]; let q;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [s / 4, (m[1][2] - m[2][1]) / s, (m[2][0] - m[0][2]) / s, (m[0][1] - m[1][0]) / s]; }
  else { const i = m[0][0] > m[1][1] && m[0][0] > m[2][2] ? 0 : m[1][1] > m[2][2] ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3, s = Math.sqrt(1 + m[i][i] - m[j][j] - m[k][k]) * 2; q = [0, 0, 0, 0]; q[0] = (m[j][k] - m[k][j]) / s; q[i + 1] = s / 4; q[j + 1] = (m[i][j] + m[j][i]) / s; q[k + 1] = (m[i][k] + m[k][i]) / s; }
  return q;
};
const fromQ = ([w, x, y, z]) => ({ right: [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)], top: [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)], back: [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)] });
const slerp = (a, b, x) => { const d = clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], -1, 1), w = Math.acos(d), s = Math.sin(w), p = s < 1e-6 ? 1 - x : Math.sin((1 - x) * w) / s, q = s < 1e-6 ? x : Math.sin(x * w) / s, r = a.map((v, i) => v * p + b[i] * q), n = Math.hypot(...r); return r.map((v) => v / n); };
/* q and -q are the same attitude, and which one you pick decides which way around a blend goes. So it's picked once, next to a fixed reference, and kept */
const like = (q, ref) => (q[0] * ref[0] + q[1] * ref[1] + q[2] * ref[2] + q[3] * ref[3] < 0 ? q.map((v) => -v) : q);
export const swing = (a, b) => { const p = toQ(a), q = toQ(b); return (2 * Math.acos(Math.min(1, Math.abs(p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3])))) / RAD; };

/** A direction from the spacecraft to the camera, by compass and height above level. */
const stand = (orbit, t, az, el) => { const U = orbit.up(t), V = orbit.ahead(t), c = Math.cos(el * RAD); return add(add(scale(V, c * Math.cos(az * RAD)), orbit.normal, c * Math.sin(az * RAD)), U, Math.sin(el * RAD)); };
const compass = (orbit, t, v) => ({ az: Math.atan2(dot(v, orbit.normal), dot(v, orbit.ahead(t))) / RAD, el: Math.asin(clamp(dot(v, orbit.up(t)), -1, 1)) / RAD });

const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
/**
 * The way from one place to the next: round by compass and up or down, never over the top. The shortest line between
 * two places can pass right above the spacecraft, where "level" means nothing and the picture spins: gimbal lock.
 */
function route(orbit, from, to, t0, t1) {
  const bend = (t) => { const a = compass(orbit, t, from(t)), b = compass(orbit, t, to(t)); return { a, b, d: wrap(b.az - a.az) }; };
  /* follow the angle between them from the middle of the turn outwards, so it can pass half a turn without flipping sides */
  const n = 48, pad = (t1 - t0) * 0.35, T = (k) => mix(t0 - pad, t1 + pad, k / n), kept = new Array(n + 1); kept[n / 2] = bend(T(n / 2)).d;
  for (const dir of [1, -1]) for (let k = n / 2 + dir; k >= 0 && k <= n; k += dir) kept[k] = kept[k - dir] + wrap(bend(T(k)).d - kept[k - dir]);
  return (t, x) => { const { a, b, d } = bend(t), y = clamp((t - t0 + pad) / (t1 - t0 + 2 * pad)) * n, i = Math.min(n - 1, Math.floor(y)), near = mix(kept[i], kept[i + 1], y - i); return stand(orbit, t, a.az + (near + wrap(d - near)) * x, mix(a.el, b.el, x)); };
}
/** Every place the camera could stand for a job. A place is a function of time, because the target moves. */
function places(orbit, job) {
  const out = [];
  if (job.kind === "charge" || job.kind === "edge") {
    for (let az = 0; az < 360; az += 12) for (const el of [7, 12, 18]) out.push({ az, el, from: (t) => stand(orbit, t, az, el) });
  } else {
    /* over its shoulder: behind the pointing line, and off to one side so the target isn't hidden. The camera follows
       the target's bearing averaged over a third of the hold, so it glides past the closest moment instead of whipping around. */
    const low = job.kind === "star" ? -62 : 5, n = 60, len0 = job.b - job.a, raw = Array.from({ length: n + 1 }, (_, k) => { const t = mix(job.a, job.b, k / n); return compass(orbit, t, scale(aimOf(orbit, job, t), -1)); });
    for (const side of [-34, -26, -18, -10, 10, 18, 26, 34]) for (const lift of job.kind === "star" ? [-12, 12, 18] : [-10, -14, -18]) {
      const dir = raw.map((b) => { const el = clamp(b.el + lift, low, 52) * RAD, az = (b.az + side) * RAD; return [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)]; });
      const soft = Array.from({ length: 2 * n + 1 }, (_, k) => { let v = [0, 0, 0]; for (let m = -36; m <= 36; m += 2) { const i = clamp(k - n / 2 + m, 0, n), w = Math.exp(-((m / 15) ** 2)); v = add(v, dir[i], w); } return unit(v); }); // from half a hold before to half a hold after
      out.push({ side, lift, from: (t) => { const y = clamp((t - job.a) / len0 + 0.5, 0, 2) * n, i = Math.min(2 * n - 1, Math.floor(y)), f = y - i, v = unit(add(scale(soft[i], 1 - f), soft[i + 1], f)); return add(add(scale(orbit.ahead(t), v[0]), orbit.normal, v[1]), orbit.up(t), v[2]); } });
    }
  }
  return out;
}

const TIPS = [[0, 0.53, 0.046], [0, -0.53, 0.046], [0.17, 0, 0], [-0.17, 0, 0]]; // wing tips and ends, in body axes
const shotCamera = (orbit, job, place, t) => level(scale(place.from(t), -1), orbit.up(t), MIDDLE[job.kind]);

function judge(orbit, job, place) {
  let c = 0;
  const looks = [0.08, 0.3, 0.55, 0.78, 0.95];
  for (const f of looks) {
    const t = mix(job.a, job.b, f), from = place.from(t), cam = shotCamera(orbit, job, place, t), Q = job.at(t), at = MIDDLE[job.kind], lit = orbit.lit(t);
    if (lit) c += 1.1 * (1 - dot(from, orbit.sun)) ** 1.5 + (dot(from, orbit.sun) < -0.55 ? 6 : 0); // the bright side, and no Sun in the lens
    for (const v of TIPS) { const q = [0, 1, 2].map((k) => Q[0][k] * v[0] + Q[1][k] * v[1] + Q[2][k] * v[2]), p = onScreen(cam, add(scale(world(cam, ray(at[0], at[1])), NEAR[job.kind]), q)); if (p) c += 14 * Math.max(0, Math.abs(p[1]) - 0.88) + 12 * Math.max(0, p[0] - 0.92) + 12 * Math.max(0, -0.14 - p[0]); } // nothing cropped, nothing under the words
    const top = Math.abs(dot(from, Q[2])); // how flat the wings look
    if (job.kind === "charge") {
      const k = dot(from, orbit.sun); c += 7 * Math.max(0, 0.42 - k) + 9 * Math.max(0, k - 0.84); // see the cells, but at a slant
      const p = onScreen(cam, add(scale(from, -3), orbit.sun, 1)); if (p) { const dx = (p[0] - at[0]) * LENS.aspect, dy = p[1] - at[1]; c += 1.6 * Math.max(0, 0.32 - dy) + 1.2 * Math.max(0, -dx - 0.2); } // the Sun line goes up, and away from the words
    } else if (job.kind === "edge") {
      c += 5 * Math.max(0, 0.2 - top) + 3 * Math.max(0, top - 0.55);
      const v = dot(from, orbit.ahead(t)); c += 3 * Math.max(0, 0.25 - v) + 3 * Math.max(0, v - 0.8); // from ahead, so the thin side shows
    } else {
      const v = job.kind === "star" ? job.dir : add(placeAt(orbit, job.place, t), orbit.pos(t), -1), p = onScreen(cam, v);
      if (!p) c += 20; else c += 26 * Math.max(0, -0.2 - p[0]) + 26 * Math.max(0, p[0] - 0.8) + 26 * Math.max(0, -0.66 - p[1]) + 20 * Math.max(0, p[1] - 0.84) + 4 * Math.max(0, 0.5 - Math.hypot((p[0] - at[0]) * LENS.aspect, p[1] - at[1]));
      c += 2.5 * Math.max(0, 0.3 - top) + 4 * Math.max(0, top - 0.78); // never flat-on: the body has to show
    }
  }
  return c / looks.length;
}

/** Pick one place per job, so that each is good and none is far from the last. */
export function chooseShots(plan) {
  const { orbit, jobs, turns } = plan, all = jobs.map((j) => places(orbit, j).map((p) => ({ ...p, c: judge(orbit, j, p) })));
  let paths = all[0].map((p) => ({ cost: p.c, list: [p] }));
  const gap = (p, q) => Math.hypot(wrap(q.az - p.az) * Math.cos((((p.el + q.el) / 2) * Math.PI) / 180), q.el - p.el); // degrees of travel, near enough
  for (let i = 1; i < jobs.length; i++) {
    const ts = [turns[i - 1].t0, (turns[i - 1].t0 + turns[i - 1].t1) / 2, turns[i - 1].t1], before = paths.map((p) => ts.map((t) => compass(orbit, t, p.list[i - 1].from(t))));
    paths = all[i].map((p) => {
      const now = ts.map((t) => compass(orbit, t, p.from(t))); let pick = null;
      paths.forEach((q, k) => { let w = 0; for (let m = 0; m < 3; m++) w = Math.max(w, gap(before[k][m], now[m])); const cost = q.cost + (w / 42) ** 2 + (w > 115 ? 30 : 0); if (!pick || cost < pick.cost) pick = { cost, list: q.list }; });
      return { cost: pick.cost + p.c, list: [...pick.list, p] };
    });
  }
  const list = paths.reduce((x, y) => (y.cost < x.cost ? y : x)).list, routes = turns.map((m, i) => route(orbit, list[i].from, list[i + 1].from, m.t0, m.t1));
  const travel = (at, t0, t1) => { let w = 0, p = null; for (let m = 0; m <= 16; m++) { const q = compass(orbit, mix(t0, t1, m / 16), at(mix(t0, t1, m / 16), m / 16)); if (p) w += gap(p, q); p = q; } return w; };
  /* how far the camera travels in each hold and turn, so the clock can give the long ones more time */
  return { list, routes, holds: jobs.map((j, i) => travel(list[i].from, j.a, j.b)), turns: turns.map((m, i) => travel(routes[i], m.t0, m.t1)) };
}

/** A far view of the whole lap: day side showing, the ring open, north near the top, and an easy flight to or from `next`. */
function farView(plan, t, next, keep, middle) {
  const { orbit, jobs } = plan, here = orbit.pos(t), all = [];
  for (let lon = 0; lon < 360; lon += 10) for (const lat of [-20, -8, 4, 16, 28, 40]) for (const tilt of [-40, -20, 0, 20, 40]) {
    const c = [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)], cam = level(scale(c, -1), spin([0, 0, 1], c, tilt * RAD), EARTH);
    const day = dot(c, orbit.sun), open = Math.abs(dot(c, orbit.normal));
    let cost = 2.2 * Math.max(0, 0.45 - day) ** 1.2 + 1.5 * Math.max(0, day - 0.88) + 2 * Math.max(0, 0.3 - open) + 1.4 * Math.max(0, open - 0.72) + (Math.abs(tilt) / 60) ** 2 + (swing(cam, next) / keep) ** 2;
    for (const j of jobs) cost += (2.4 * (1 - dot(orbit.up((j.a + j.b) / 2), c))) / jobs.length; // over the part of the lap where things happen
    cost += 14 * Math.max(0, 0.3 - dot(orbit.up(t), c)); // the spacecraft on the near side
    all.push({ cost, cam });
  }
  all.sort((a, b) => a.cost - b.cost);
  /* the best one whose flight never dips toward the ground */
  for (const { cam } of all.slice(0, 400)) {
    let low = 1e9;
    for (let k = 1; k < 20; k++) { const w = k / 20; for (const o of [w, w * w, Math.sqrt(w)]) { const a = toQ(next), c = fromQ(slerp(a, like(toQ(cam), a), o)); low = Math.min(low, len(farther(c, here, middle, w).pos)); } }
    if (low > RE + 320) return cam;
  }
  return all[0].cam;
}

const LOG = 420, far = (a, b, x) => Math.exp(mix(Math.log(a + LOG), Math.log(b + LOG), x)) - LOG; // even steps to the eye, from meters to the whole orbit
/** The camera's place when it looks at the whole Earth. */
const farPos = (cam) => scale(world(cam, ray(...EARTH)), -WIDE);

/** w: 0 beside the spacecraft, 1 the whole orbit. Where the camera is, and where the spacecraft lands on screen. */
function farther(cam, here, m, w) {
  const v = add(here, farPos(cam), -1), p = onScreen(cam, v) || m, at = [mix(m[0], p[0], w), mix(m[1], p[1], w)], d = far(0.003, len(v), w);
  let pos = add(here, world(cam, ray(at[0], at[1])), -d); const r = len(pos), low = RE + 330;
  if (r < low + 150 && d > 1) { const up = low + 40 * Math.log1p(Math.exp((r - low) / 40)); pos = scale(pos, up / r); const p2 = onScreen(cam, add(here, pos, -1)); if (p2) return { at: p2, d: len(add(here, pos, -1)), pos }; } // never through the ground
  return { at, d, pos };
}

export function makeCamera(plan, clock, { list: shots, routes }) {
  const { orbit, jobs } = plan, close = (i, t) => shotCamera(orbit, jobs[i], shots[i], t), n = jobs.length, mid = (i) => MIDDLE[jobs[i].kind];
  const first = clock.segs[0], last = clock.segs[clock.segs.length - 1], open = farView(plan, jobs[0].a, close(0, jobs[0].a), 75, mid(0)), shut = farView(plan, jobs[n - 1].b, close(n - 1, jobs[n - 1].b + 60), 62, mid(n - 1));
  const startQ = toQ(close(0, jobs[0].a)), openQ = like(toQ(open), startQ), endQ = toQ(close(n - 1, jobs[n - 1].b + 60)), shutQ = like(toQ(shut), endQ);
  /** time that eases to a stop at `stop`, so a view locked to the orbit can let go of it gently */
  const settle = (t, stop, w) => stop - w * Math.log1p(Math.exp(clamp((stop - t) / w, -60, 60)));

  /** Put the spacecraft at `at` on screen, `d` km away, for a camera facing `cam`. */
  const finish = (cam, t, at, d, near) => ({ ...cam, pos: add(orbit.pos(t), world(cam, ray(at[0], at[1])), -d), at, d, near, tan: TAN, aspect: LENS.aspect });
  const blend = (cam, t, i, w, near) => { // w: 0 beside the spacecraft, 1 the whole orbit
    if (w <= 0) return finish(cam, t, mid(i), 0.003, near);
    return { ...cam, ...farther(cam, orbit.pos(t), mid(i), w), near: Math.exp(mix(Math.log(near), Math.log(NEAR.far), w)), tan: TAN, aspect: LENS.aspect, wide: w };
  };

  return { at(s) {
    const g = clock.seg(s), x = s - g.s0, t = clock.time(s);
    if (g === first) { const w = 1 - ease((x - 3.6) / (g.S - 3.6)), o = 1 - ease((x - 2.8) / (g.S - 2.8)); return blend(fromQ(slerp(like(toQ(close(0, t)), startQ), openQ, o)), t, 0, w, NEAR[jobs[0].kind]); }
    if (g === last) { const w = ease((x - 0.4) / 5), o = ease((x - 0.3) / 7.4), q = close(n - 1, settle(t, jobs[n - 1].b + 90, 25)); return blend(fromQ(slerp(like(toQ(q), endQ), shutQ, o)), t, n - 1, w, NEAR[jobs[n - 1].kind]); }
    if (g.kind === "turn") {
      const i = g.turn, y = ease((x + 0.5) / (g.S + 1)), b = ease(x / g.S), c = routes[i](t, y), a = MIDDLE[jobs[i].kind], z = MIDDLE[jobs[i + 1].kind], at = [mix(a[0], z[0], b), mix(a[1], z[1], b)];
      return finish(level(scale(c, -1), orbit.up(t), at), t, at, 0.003, mix(NEAR[jobs[i].kind], NEAR[jobs[i + 1].kind], b) + NEAR.turn * 4 * b * (1 - b));
    }
    /* holding: the last half second of the flight in, and the first of the flight out, belong to the turns either side */
    const i = g.job, edge = 0.5; let c = shots[i].from(t);
    if (i && x < edge) { const S = clock.segs[clock.segs.indexOf(g) - 1].S; c = routes[i - 1](t, ease((S + x + edge) / (S + 1))); }
    if (i < n - 1 && x > g.S - edge) { const S = clock.segs[clock.segs.indexOf(g) + 1].S; c = routes[i](t, ease((x - g.S + edge) / (S + 1))); }
    const cam = level(scale(c, -1), orbit.up(t), MIDDLE[jobs[i].kind]);
    if (!g.lapse) return finish(cam, t, MIDDLE[jobs[i].kind], 0.003, NEAR[jobs[i].kind]);
    /* a long wait: straight back, let time run, straight in again, turning slowly the whole way */
    const L = g.lapse, y = x - L.s0; if (y <= 0 || y >= L.L) return finish(cam, t, MIDDLE[jobs[i].kind], 0.003, NEAR[jobs[i].kind]);
    const tA = clock.time(g.s0 + L.s0 + 2), tB = clock.time(g.s0 + L.s0 + L.L - 2), refA = toQ(close(i, tA)), refB = like(toQ(close(i, tB)), refA), qA = like(toQ(close(i, settle(t, tA, 18))), refA), qB = like(toQ(close(i, -settle(-t, -tB, 18))), refB);
    return blend(fromQ(slerp(qA, qB, ease((y - 0.8) / (L.L - 1.6)))), t, i, ease(y / 3) * (1 - ease((y - L.L + 3) / 3)), NEAR[jobs[i].kind]);
  } };
}
export { RE };
