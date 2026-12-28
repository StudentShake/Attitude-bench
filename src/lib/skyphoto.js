/**
 * skyphoto.js: the photo a camera would take from a place, at a time, pointing
 * some way. Real stars and real orbits, made-up noise. It's the practice photo
 * on the Sky page, and it's how the star tracker is tested: here the right
 * answer is known.
 */
import { aberrate, apply, cameraQ, earthVelocity, fromRaDec, j2000ToEnu, project } from "./frames.js";
import { mul, transpose, RAD } from "./attitude.js";
import { sightline, seen } from "./satellites.js";

/** Random numbers that come out the same every time. */
function dice(seed) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, bell: () => (next() + next() + next() + next() + next() + next() - 3) * 1.414 };
}

/** A star's tint from its B − V colour: blue-white through yellow to orange. */
function tint(bv) {
  const t = Math.max(-0.3, Math.min(1.9, bv));
  return [Math.min(1, 0.72 + 0.3 * (t + 0.3)), Math.min(1, 0.86 + 0.12 * (t < 0.5 ? t + 0.3 : 1.3 - t)), Math.max(0.5, 1.02 - 0.3 * Math.max(0, t))];
}

// the galaxy's north pole and its centre, in J2000
const GALAXY = { pole: fromRaDec(192.8595 * RAD, 27.1284 * RAD), heart: fromRaDec(266.405 * RAD, -28.936 * RAD) };

/** East, north, up to camera: azimuth and elevation of the lens, and how far the picture leans. */
export const aimQ = (az, el, lean = 0) => cameraQ(Math.PI / 2 - az, el, lean);

/**
 * @param look   { az, el, lean } in radians
 * @param stars  a star table for that year
 * @param sats   satellites to draw, already read; `glow` makes them brighter than life so the streaks show
 * Returns the pixels and the truth: the attitude at the middle of the exposure.
 */
export function takePhoto({ w = 1600, h = 1200, f = 1100, k1 = 0, look, site, open, seconds, stars, sats = [], glow = 1, limit = 5.6, haze = 1, milky = 15, noise = 2.1, seed = 7, opts }) {
  const lens = { f, k1, cx: w / 2, cy: h / 2 }, rnd = dice(seed), light = new Float32Array(w * h * 3), body = aimQ(look.az, look.el, look.lean);
  const steps = Math.max(3, Math.ceil(seconds * 2)), at = (i) => open + (seconds * 1000 * (i + 0.5)) / steps, wind = earthVelocity(open);
  const qAt = (ms) => mul(body, j2000ToEnu(ms, site, opts));

  const drop = (px, py, amount, colour, soft = 1.15) => {
    const r = Math.min(26, Math.ceil(soft * 3 + Math.sqrt(Math.max(0, Math.log(1 + amount / 3))) * soft)), x0 = Math.floor(px), y0 = Math.floor(py), k = -1 / (2 * soft * soft);
    for (let y = Math.max(0, y0 - r); y <= Math.min(h - 1, y0 + r); y++) for (let x = Math.max(0, x0 - r); x <= Math.min(w - 1, x0 + r); x++) {
      const d2 = (x + 0.5 - px) ** 2 + (y + 0.5 - py) ** 2, v = amount * (Math.exp(k * d2) + 0.012 / (1 + (d2 / 9) ** 1.5)); // a sharp core and a faint halo
      if (v < 0.02) continue;
      const o = 3 * (y * w + x); light[o] += v * colour[0]; light[o + 1] += v * colour[1]; light[o + 2] += v * colour[2];
    }
  };

  for (let s = 0; s < steps; s++) { // the sky turns while the shutter is open
    const Q = qAt(at(s));
    for (let i = 0; i < stars.n && stars.mag[i] <= limit; i++) {
      const p = project(lens, apply(Q, aberrate([stars.v[3 * i], stars.v[3 * i + 1], stars.v[3 * i + 2]], wind)));
      if (p && p[0] > -20 && p[1] > -20 && p[0] < w + 20 && p[1] < h + 20) drop(p[0], p[1], (3600 * 10 ** (-0.4 * stars.mag[i])) / steps, tint(stars.bv[i]));
    }
  }

  const drawn = [];
  for (const sat of sats) {
    const n = Math.max(40, Math.ceil(seconds * 60)), dots = [];
    for (let i = 0; i <= n; i++) {
      const ms = open + (seconds * 1000 * i) / n, line = sightline(ms, site, opts), s = seen(sat, line, 0.02);
      if (!s || !s.lit) continue;
      const p = project(lens, apply(mul(body, line.enu), s.teme));
      if (p && p[0] > -30 && p[1] > -30 && p[0] < w + 30 && p[1] < h + 30) dots.push([p, s.range]);
    }
    if (dots.length < 2) continue;
    const long = Math.hypot(dots[0][0][0] - dots[dots.length - 1][0][0], dots[0][0][1] - dots[dots.length - 1][0][1]);
    for (const [p, range] of dots) drop(p[0], p[1], ((60 * glow * Math.max(1, long / 2.6)) / dots.length) * (1000 / range) ** 2, [1, 0.97, 0.9], 0.95);
    drawn.push(sat);
  }

  // the sky's own light: brighter low down, and grain
  const enu = transpose(body), data = new Uint8ClampedArray(w * h * 4), upAt = (x, y) => { const X = (x - lens.cx) / f, Y = (y - lens.cy) / f, n = Math.sqrt(1 + X * X + Y * Y); return (enu[2][0] * X + enu[2][1] * Y + enu[2][2]) / n; };
  const mid = open + seconds * 500, pole = apply(qAt(mid), GALAXY.pole), heart = apply(qAt(mid), GALAXY.heart);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = (x - lens.cx) / f, Y = (y - lens.cy) / f, n = Math.sqrt(1 + X * X + Y * Y), out = (pole[0] * X + pole[1] * Y + pole[2]) / n, near = (heart[0] * X + heart[1] * Y + heart[2]) / n;
    // the Milky Way: a soft band along the galaxy's plane, brighter towards its middle, with a few dark clouds
    const cloud = 0.75 + 0.25 * Math.sin(9 * near + 14 * out) * Math.sin(23 * near - 11 * out + 1.3), way = milky * (0.55 + 0.45 * near) * cloud * Math.exp(-((out / 0.13) ** 2));
    const up = Math.max(0, upAt(x, y)), low = haze * (13 + 34 * Math.exp(-up * 3.4)), o = y * w + x, g = rnd.bell() * noise;
    data[4 * o] = low * 0.72 + way + light[3 * o] + g + rnd.bell() * 0.8;
    data[4 * o + 1] = low * 0.8 + way * 0.94 + light[3 * o + 1] + g + rnd.bell() * 0.6;
    data[4 * o + 2] = low * 1.12 + way * 1.05 + light[3 * o + 2] + g + rnd.bell() * 0.9;
    data[4 * o + 3] = 255;
  }
  return { w, h, data, truth: { Q: qAt(mid), lens, mid, sats: drawn } };
}

/** Colour pixels to the grey picture the tracker wants. */
export function toGrey(data, w, h) {
  const g = new Float32Array(w * h);
  for (let i = 0; i < g.length; i++) g[i] = (data[4 * i] + data[4 * i + 1] + data[4 * i + 2]) / 3;
  return g;
}
