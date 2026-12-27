/**
 * scenes.js: a list of slews as pure functions of time.
 *
 * A plan is one start attitude and a list of scenes. A scene stores only where
 * it ends, so two scenes can never disagree about the attitude between them.
 * Every frame is built from the verified library, so the picture, the
 * read-outs and anything exported later all show the same numbers.
 *
 * Path and timing are separate choices:
 *   path    "single"    one turn about the axis of the relative rotation
 *           "sequence"  the relative rotation as 3-2-1 angles, one turn at a time
 *   timing  "smooth"    s(x) = 10x³ − 15x⁴ + 6x⁵: starts and ends at rest
 *           "steady"    s(x) = x: constant rate
 *
 * Quaternions are library order (scalar first). Angles are degrees, times are
 * seconds, rates are degrees per second in body axes.
 */
import { mul, transpose, dcmToQuat, canonicalQuat, normalizeQuat, DEG } from "./attitude.js";
import { quatToQ, QToEA, QToSAR, SARToQ, toCourseQuat, fromCourseQuat, meshQuat, rotateByXYZW } from "./course.js";
import { wrap180 } from "./director.js";

export const MAX_SCENES = 8;
export const SECONDS = { min: 1, max: 120 };
export const PATHS = ["single", "sequence"];
export const TIMINGS = ["smooth", "steady"];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const E = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const SEQ = [3, 2, 1];

/** Progress and its derivative, both over x in [0, 1]. */
export const TIMING = {
  smooth: { s: (x) => x * x * x * (10 + x * (6 * x - 15)), ds: (x) => 30 * x * x * (1 - x) * (1 - x), peak: 1.875 },
  steady: { s: (x) => x, ds: () => 1, peak: 1 },
};

/** The rotation that carries attitude a to attitude b: Q_rel = Q_b Q_aᵀ. */
export const relativeQ = (qa, qb) => mul(quatToQ(qb), transpose(quatToQ(qa)));

/**
 * The turns a scene is made of. Each leg is a fixed body axis, an angle in
 * degrees and its share [x0, x1] of the scene. Legs of a sequence get time in
 * proportion to their angle, so no leg has to go faster than the others.
 */
export function legsFor(qa, qb, path) {
  const R = relativeQ(qa, qb);
  if (path === "sequence") {
    const ea = QToEA(R, SEQ);
    const ang = [wrap180(ea.alpha), ea.beta, wrap180(ea.gamma)];
    const total = ang.reduce((n, a) => n + Math.abs(a), 0);
    if (total < 1e-9) return [];
    let x = 0;
    return ang.map((theta, k) => {
      const x0 = x;
      x += Math.abs(theta) / total;
      return { u: E[SEQ[k] - 1], theta, x0, x1: k === 2 ? 1 : x, axis: SEQ[k] - 1, step: k };
    }).filter((l) => Math.abs(l.theta) > 1e-9);
  }
  const { u, theta } = QToSAR(R);
  return u ? [{ u, theta, x0: 0, x1: 1, axis: null, step: 0 }] : [];
}

/** Work out start times, end times, legs and peak rates once per plan. */
export function prepare(plan) {
  let t = 0;
  let from = canonicalQuat(normalizeQuat(plan.start));
  const scenes = plan.scenes.map((sc, index) => {
    const to = canonicalQuat(normalizeQuat(sc.to));
    const legs = legsFor(from, to, sc.path);
    const angle = legs.reduce((n, l) => n + Math.abs(l.theta), 0);
    const peak = legs.reduce((m, l) => Math.max(m, (Math.abs(l.theta) / ((l.x1 - l.x0) * sc.seconds)) * TIMING[sc.timing].peak), 0);
    const out = { ...sc, index, from, to, legs, angle, peak, t0: t, t1: t + sc.seconds };
    t = out.t1;
    from = to;
    return out;
  });
  return { ...plan, scenes, total: t };
}

/** The shortest time a scene can take without passing a rate limit (degrees per second). */
export const shortestSeconds = (scene, maxRate) => (scene.angle * TIMING[scene.timing].peak) / maxRate;

/**
 * Everything about one instant.
 * @returns quat (library), Q, index, x (0..1 in the scene), omega (body, °/s),
 *          rate (°/s), leg, spin (what to draw), settled (no turn under way)
 */
export function stateAt(ready, time) {
  if (!ready.scenes.length) {
    const quat = canonicalQuat(normalizeQuat(ready.start));
    return { quat, Q: quatToQ(quat), index: -1, x: 0, omega: [0, 0, 0], rate: 0, leg: null, spin: null, settled: true };
  }
  const t = clamp(time, 0, ready.total);
  let index = ready.scenes.findIndex((s) => t < s.t1);
  if (index < 0) index = ready.scenes.length - 1;
  const sc = ready.scenes[index];
  const x = clamp((t - sc.t0) / sc.seconds, 0, 1);
  const still = (quat) => ({ quat, Q: quatToQ(quat), index, x, omega: [0, 0, 0], rate: 0, leg: null, spin: null, settled: true });
  if (x >= 1) return still(sc.to);
  if (!sc.legs.length) return still(sc.from);

  const { s, ds } = TIMING[sc.timing];
  let Q = quatToQ(sc.from);
  let k = sc.legs.findIndex((l) => x < l.x1);
  if (k < 0) k = sc.legs.length - 1;
  for (let i = 0; i < k; i++) Q = mul(SARToQ(sc.legs[i].u, sc.legs[i].theta), Q);

  const leg = sc.legs[k];
  const span = leg.x1 - leg.x0;
  const y = clamp((x - leg.x0) / span, 0, 1);
  const done = leg.theta * s(y);
  const before = Q;
  Q = mul(SARToQ(leg.u, done), Q);
  const quat = canonicalQuat(dcmToQuat(Q));
  const rateSigned = (leg.theta * ds(y)) / (span * sc.seconds);

  // for the drawing: the axis and the start of its arc, in inertial coordinates
  const m = meshQuat(dcmToQuat(before));
  const ref = leg.axis === null ? null : E[(leg.axis + 1) % 3];
  return {
    quat, Q, index, x, leg: { ...leg, done, y },
    omega: leg.u.map((c) => c * rateSigned),
    rate: Math.abs(rateSigned),
    spin: { axis: rotateByXYZW(m, leg.u), arcFrom: ref ? rotateByXYZW(m, ref) : null, angle: done / DEG, axisIndex: leg.axis },
    settled: false,
  };
}

/* ---------- editing: every function returns a new plan ---------- */

let uid = 0;
export const newId = () => `s${Date.now().toString(36)}${(uid++).toString(36)}`;

export const makeScene = (to, extra = {}) => ({
  id: newId(), name: "", to: canonicalQuat(normalizeQuat(to)), seconds: 8, path: "single", timing: "smooth", ...extra,
});

export const patchScene = (plan, id, patch) => ({
  ...plan, scenes: plan.scenes.map((s) => (s.id === id ? { ...s, ...patch } : s)),
});

export function moveScene(plan, id, by) {
  const i = plan.scenes.findIndex((s) => s.id === id);
  const j = clamp(i + by, 0, plan.scenes.length - 1);
  if (i < 0 || i === j) return plan;
  const scenes = plan.scenes.slice();
  scenes.splice(j, 0, scenes.splice(i, 1)[0]);
  return { ...plan, scenes };
}

/** Put the scenes in the order of a list of ids. Ids that aren't in the plan are ignored; missing ones keep their order at the end. */
export function orderScenes(plan, ids) {
  const at = new Map(ids.map((id, i) => [id, i]));
  const scenes = plan.scenes.map((s, i) => [at.has(s.id) ? at.get(s.id) : ids.length + i, s]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  return scenes.every((s, i) => s === plan.scenes[i]) ? plan : { ...plan, scenes };
}

export const removeScene = (plan, id) => ({ ...plan, scenes: plan.scenes.filter((s) => s.id !== id) });

/* ---------- files and links ---------- */

const FORMAT = "attitude-bench.scenes";
const round = (v) => Math.round(v * 1e7) / 1e7;
const courseQ = (q) => toCourseQuat(q).map(round);

/** The .scene.json content. Quaternions are written in course order (scalar last). */
export function toFile(plan) {
  return {
    format: FORMAT, version: 1, name: plan.name, maxRate: plan.maxRate ?? null,
    start: { q: courseQ(plan.start) },
    scenes: plan.scenes.map((s) => ({ name: s.name, to: { q: courseQ(s.to) }, seconds: s.seconds, path: s.path, timing: s.timing })),
  };
}

const readQ = (v, where) => {
  const q = v && v.q;
  if (!Array.isArray(q) || q.length !== 4 || !q.every((n) => typeof n === "number" && isFinite(n)) || Math.hypot(...q) < 1e-6) {
    throw new Error(`${where} needs a quaternion with four numbers.`);
  }
  return canonicalQuat(normalizeQuat(fromCourseQuat(q)));
};

/** Read a file back. Throws an Error whose message can be shown to the person. */
export function fromFile(data) {
  if (!data || data.format !== FORMAT) throw new Error("This isn't an Attitude Bench scene file.");
  if (data.version !== 1) throw new Error(`This file is version ${data.version}. This page reads version 1.`);
  if (!Array.isArray(data.scenes)) throw new Error("This file has no list of scenes.");
  if (data.scenes.length > MAX_SCENES) throw new Error(`This file has ${data.scenes.length} scenes. The limit is ${MAX_SCENES}.`);
  const maxRate = Number(data.maxRate);
  return {
    name: String(data.name || "Untitled plan").slice(0, 60),
    maxRate: isFinite(maxRate) && maxRate > 0 ? maxRate : null,
    start: readQ(data.start, "The start"),
    scenes: data.scenes.map((s, i) => makeScene(readQ(s.to, `Scene ${i + 1}`), {
      name: String(s.name || "").slice(0, 40),
      seconds: clamp(Number(s.seconds) || 8, SECONDS.min, SECONDS.max),
      path: PATHS.includes(s.path) ? s.path : "single",
      timing: TIMINGS.includes(s.timing) ? s.timing : "smooth",
    })),
  };
}

/** A plan as a short string for a link. */
export function toLink(plan) {
  const f = toFile(plan);
  const r = (q) => q.map((v) => Math.round(v * 1e5));
  const small = [1, f.name, f.maxRate || 0, r(f.start.q), f.scenes.map((s) => [s.name, r(s.to.q), s.seconds, PATHS.indexOf(s.path), TIMINGS.indexOf(s.timing)])];
  const bytes = new TextEncoder().encode(JSON.stringify(small));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromLink(text) {
  try {
    const bin = atob(String(text).replace(/-/g, "+").replace(/_/g, "/"));
    const small = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    const [version, name, maxRate, start, scenes] = small;
    const q = (a) => ({ q: a.map((v) => v / 1e5) });
    return fromFile({
      format: FORMAT, version, name, maxRate, start: q(start),
      scenes: scenes.map(([n, to, seconds, p, t]) => ({ name: n, to: q(to), seconds, path: PATHS[p], timing: TIMINGS[t] })),
    });
  } catch {
    return null;
  }
}
