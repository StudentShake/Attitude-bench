/**
 * jobs.js: what a spacecraft can be pointed at, and the turns between.
 *
 * A job puts one body axis on something. That leaves one free turn, the roll about that axis, and the plan
 * picks the roll that keeps the turns before and after it small. A turn runs between two jobs whose targets both
 * keep moving, so it is worked out in the frame of the job it leaves: the leftover rotation is scaled from none
 * to all of it. The rate then joins up with the job at both ends, with no jump for the eye to catch.
 */
import { DEG, RAD, mul, transpose } from "../attitude.js";
import { QToSAR, SARToQ } from "../course.js";
import { cross, dot, fromRaDec, j2000ToTeme, apply, unit } from "../frames.js";
import { PEAK, add, ease, placeAt, scale } from "./world.js";

/** The example spacecraft: cells on +z, the camera on -z, the antenna on +x, and +x is its thin end. */
export const FACES = { cells: [0, 0, 1], camera: [0, 0, -1], antenna: [1, 0, 0], thin: [1, 0, 0], tail: [-1, 0, 0] };

export const JOBS = {
  charge: { name: "Charge", face: "cells", says: "Solar cells on the Sun", rolls: [0, 90, 180, 270] },
  photo: { name: "Take a photo", face: "camera", says: "Camera on the target", at: "targets", rolls: [0, 90, 180, 270] },
  send: { name: "Send it home", face: "antenna", says: "Antenna on the station", at: "stations", rolls: [0, 90, 180, 270] },
  edge: { name: "Fly edge-on", face: "thin", says: "Thin side to the air", rolls: [0, 180, 360, 540] }, // 360 and up: the other end leads
  star: { name: "Look at a star", face: "camera", says: "Camera on a star", at: "stars", rolls: [0, 90, 180, 270] },
};

/** [Q] (inertial to body) with `face` along `dir`, and the roll measured from `hint`. */
export function pointed(face, dir, hint, roll = 0) {
  const a = unit(dir), b = unit(add(hint, a, -dot(hint, a))), c = cross(a, b);
  const f = face, g = Math.abs(f[0]) > 0.5 ? [0, 0, 1] : [1, 0, 0], h = cross(f, g); // a matching triad fixed in the body
  const r = roll * RAD, k = Math.cos(r), s = Math.sin(r), b2 = add(scale(b, k), c, s), c2 = add(scale(c, k), b, -s);
  return [0, 1, 2].map((i) => [0, 1, 2].map((j) => f[i] * a[j] + g[i] * b2[j] + h[i] * c2[j]));
}

/** What the job's face points at, at a time, as a unit vector. */
export function aimOf(orbit, job, t) {
  if (job.kind === "charge") return orbit.sun;
  if (job.kind === "edge") return orbit.ahead(t);
  if (job.kind === "star") return job.dir;
  return unit(add(placeAt(orbit, job.place, t), orbit.pos(t), -1));
}
export const starDirection = (ms, star) => unit(apply(j2000ToTeme(ms), fromRaDec(star.ra * RAD, star.dec * RAD)));

const HINTS = { ahead: (o, t) => o.ahead(t), up: (o, t) => o.up(t), side: (o) => o.normal, sun: (o) => o.sun };
/** The first hint that stays well away from the pointing line the whole time it's needed. */
export function pickHint(orbit, job, t0, t1) {
  const order = { charge: ["ahead", "side", "up"], photo: ["ahead", "side", "sun"], send: ["sun", "side", "up"], edge: ["up"], star: ["ahead", "side", "up"] }[job.kind];
  let best = null;
  for (const name of order) {
    let worst = 1;
    for (let k = 0; k <= 24; k++) { const t = t0 + ((t1 - t0) * k) / 24; worst = Math.min(worst, 1 - Math.abs(dot(aimOf(orbit, job, t), unit(HINTS[name](orbit, t))))); }
    if (worst > 0.12) return name; // 28 degrees or more apart
    if (!best || worst > best.worst) best = { name, worst };
  }
  return best.name;
}

/** The attitude a job asks for, as a function of time. */
export const faceOf = (job) => FACES[job.kind === "edge" && job.roll >= 360 ? "tail" : JOBS[job.kind].face];
export const modeOf = (orbit, job) => (t) => pointed(faceOf(job), aimOf(orbit, job, t), HINTS[job.hint](orbit, t), job.roll);

export const angleBetween = (A, B) => QToSAR(mul(B, transpose(A))).theta;

/** The turn from one moving attitude to another. `from` and `to` give [Q] at a time. */
export function makeTurn(from, to, t0, t1) {
  const rel = (t) => { const { u, theta } = QToSAR(mul(to(t), transpose(from(t)))); return u ? scale(u, theta) : [0, 0, 0]; };
  const mid = rel((t0 + t1) / 2), size = Math.hypot(...mid);
  /* 170 degrees one way is 190 the other. Stay on the side we started, or the spacecraft would snap around. */
  const same = (t) => { const v = rel(t), n = Math.hypot(...v); if (n < 1e-9) return v; const w = scale(v, (n - 360) / n); return Math.hypot(...add(v, mid, -1)) <= Math.hypot(...add(w, mid, -1)) ? v : w; };
  const at = (t) => {
    if (t <= t0) return from(t);
    if (t >= t1) return to(t);
    const v = same(t), n = Math.hypot(...v);
    return n < 1e-9 ? from(t) : mul(SARToQ(v, n * ease((t - t0) / (t1 - t0))), from(t));
  };
  return { t0, t1, angle: size, at };
}

/** Seconds a turn needs so that its own fastest moment stays inside the limit. */
export const turnSeconds = (angle, limit) => Math.max(40, (PEAK * angle) / limit);
/** Degrees per second at a time, from any attitude function. */
export const rateAt = (at, t, h = 0.25) => QToSAR(mul(at(t + h), transpose(at(t - h)))).theta / (2 * h);
export { DEG };
