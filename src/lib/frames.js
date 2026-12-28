/**
 * frames.js: the coordinate frames between an orbit file and a photo of the sky.
 *
 * Every matrix here is a [Q] in the site's own sense: it takes components in the
 * first frame to components in the second, and its rows are the second frame's
 * axes. The turns are the same M1, M2 and M3 as everywhere else.
 *
 *   J2000  the star map's frame. The equator and equinox at noon on 1 Jan 2000.
 *   MOD    mean of date. J2000 carried forward by precession.
 *   TOD    true of date. MOD plus nutation, the axis's small wobble.
 *   TEME   true equator, mean equinox. The frame SGP4 answers in.
 *   ECEF   turns with the Earth. A place on the ground stands still in it.
 *   ENU    east, north, up at one place.
 *   CAM    x to the right of the picture, y down, z out through the lens.
 *
 * Angles are radians, distances kilometres, times are milliseconds of UTC since
 * 1970 (what Date gives you), and may carry a fraction.
 */
import { M1, M2, M3, mul, transpose, RAD } from "./attitude.js";
import { NUTATION_1980 } from "../data/nutation1980.js";

const TAU = 2 * Math.PI, ARCSEC = RAD / 3600, DAY = 86400000;
const NOON_2000 = Date.UTC(2000, 0, 1, 12);

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (v) => { const n = Math.hypot(v[0], v[1], v[2]); return [v[0] / n, v[1] / n, v[2] / n]; };
export const apply = (Q, v) => [dot(Q[0], v), dot(Q[1], v), dot(Q[2], v)];
/** The angle between two directions. Stays exact for tiny angles, where acos doesn't. */
export const between = (a, b) => { const c = cross(a, b); return Math.atan2(Math.hypot(c[0], c[1], c[2]), dot(a, b)); };
const wrap = (a) => ((a % TAU) + TAU) % TAU;

/* ---------- time ---------- */

/** How far atomic time runs ahead of UTC, in seconds, from the day each leap second took effect. */
const LEAPS = [[1999, 0, 32], [2006, 0, 33], [2009, 0, 34], [2012, 6, 35], [2015, 6, 36], [2017, 0, 37]];
export function taiMinusUtc(ms) {
  let s = 32;
  for (const [y, m, v] of LEAPS) if (ms >= Date.UTC(y, m, 1)) s = v;
  return s;
}

/**
 * UT1 − UTC in seconds: how far the turning Earth has drifted from the clocks.
 * Published by the IERS; one value each half year from January 2017, the last
 * few of them forecasts. A tenth of a second moves you 40 m, which a satellite
 * 500 km away shows as 15 arcseconds.
 */
const UT1 = [0.591, 0.36, 0.216, 0.071, -0.036, -0.174, -0.177, -0.24, -0.175, -0.167, -0.11, -0.069, -0.02, -0.036, 0.009, -0.004, 0.046, 0.043, 0.074, 0.051, 0.088, 0.102, 0.109, 0.113];
export function dut1At(ms) {
  const x = ((ms - Date.UTC(2017, 0, 1)) / DAY / 365.25) * 2;
  if (x < 0) return 0; // under a second out, by definition
  const i = Math.min(UT1.length - 2, Math.floor(x)), a = Math.min(1, x - i);
  return UT1[i] * (1 - a) + UT1[i + 1] * a;
}

const daysUT1 = (ms, dut1 = 0) => (ms - NOON_2000) / DAY + dut1 / 86400;
/** Julian centuries of terrestrial time since J2000: what precession and nutation run on. */
export const centuries = (ms) => ((ms - NOON_2000) / DAY + (taiMinusUtc(ms) + 32.184) / 86400) / 36525;

/** Greenwich mean sidereal time (1982): how far the Earth has turned from the mean equinox. */
export function gmst(ms, dut1 = 0) {
  const d = daysUT1(ms, dut1), T = d / 36525;
  const s = 67310.54841 + 86400 * (d - Math.floor(d)) + T * (8640184.812866 + T * (0.093104 - T * 6.2e-6));
  return wrap((s / 86400) * TAU);
}

/* ---------- precession, nutation, and the equinox ---------- */

/** The three precession angles (IAU 1976). */
export function precession(T) {
  return {
    zeta: T * (2306.2181 + T * (0.30188 + T * 0.017998)) * ARCSEC,
    theta: T * (2004.3109 - T * (0.42665 + T * 0.041833)) * ARCSEC,
    z: T * (2306.2181 + T * (1.09468 + T * 0.018203)) * ARCSEC,
  };
}

/** Nutation in longitude and in tilt, and the mean tilt of the Earth's axis (IAU 1980). */
export function nutation(T) {
  const arg = (a, b, c, d, turns) => ((a + T * (b + T * (c + T * d))) * ARCSEC + ((turns * T) % 1) * TAU);
  const l = arg(485866.733, 715922.633, 31.31, 0.064, 1325);
  const lp = arg(1287099.804, 1292581.224, -0.577, -0.012, 99);
  const F = arg(335778.877, 295263.137, -13.257, 0.011, 1342);
  const D = arg(1072261.307, 1105601.328, -6.891, 0.019, 1236);
  const node = arg(450160.28, -482890.539, 7.455, 0.008, -5);
  let psi = 0, eps = 0;
  for (let i = NUTATION_1980.length - 1; i >= 0; i--) { // smallest first, so nothing is lost to rounding
    const [a, b, c, d, e, s, st, k, kt] = NUTATION_1980[i];
    const x = a * l + b * lp + c * F + d * D + e * node;
    psi += (s + st * T) * Math.sin(x);
    eps += (k + kt * T) * Math.cos(x);
  }
  const mean = (84381.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) * ARCSEC;
  return { dpsi: psi * 1e-4 * ARCSEC, deps: eps * 1e-4 * ARCSEC, mean };
}

/**
 * J2000 to TEME as the seven turns it is made of, first to last. `why` groups
 * them: three for precession, three for nutation, one to put the x axis back on
 * the mean equinox. `ddpsi` and `ddeps` are the small published corrections, for
 * anyone who has them.
 */
export function temeSteps(ms, { ddpsi = 0, ddeps = 0 } = {}) {
  const T = centuries(ms), p = precession(T), n = nutation(T);
  const psi = n.dpsi + ddpsi, eps = n.mean + n.deps + ddeps;
  return [
    { axis: 3, angle: -p.zeta, why: "precession" },
    { axis: 2, angle: p.theta, why: "precession" },
    { axis: 3, angle: -p.z, why: "precession" },
    { axis: 1, angle: n.mean, why: "nutation" },
    { axis: 3, angle: -psi, why: "nutation" },
    { axis: 1, angle: -eps, why: "nutation" },
    { axis: 3, angle: psi * Math.cos(n.mean), why: "equinox" },
  ];
}

const M = [null, M1, M2, M3];
/** Multiply turns together. The first turn goes on the right. */
export const chain = (steps) => steps.reduce((Q, s) => mul(M[s.axis](s.angle), Q), [[1, 0, 0], [0, 1, 0], [0, 0, 1]]);

export const j2000ToTeme = (ms, opts) => chain(temeSteps(ms, opts));
export const temeToJ2000 = (ms, opts) => transpose(j2000ToTeme(ms, opts));

/* ---------- the turning Earth ---------- */

/** TEME to ECEF: one turn about the pole, by sidereal time. Polar motion (xp, yp) is under half an arcsecond. */
export function temeToEcef(ms, { dut1 = dut1At(ms), xp = 0, yp = 0 } = {}) {
  const Q = M3(gmst(ms, dut1));
  return xp || yp ? mul(M2(-xp), mul(M1(-yp), Q)) : Q;
}
export const ecefToTeme = (ms, opts) => transpose(temeToEcef(ms, opts));

const A = 6378.137, FLAT = 1 / 298.257223563, E2 = FLAT * (2 - FLAT); // the WGS 84 ellipsoid

/** A place (lat, lon in radians, height in km above the ellipsoid) in ECEF. */
export function siteEcef({ lat, lon, h = 0 }) {
  const s = Math.sin(lat), c = Math.cos(lat), N = A / Math.sqrt(1 - E2 * s * s);
  return [(N + h) * c * Math.cos(lon), (N + h) * c * Math.sin(lon), (N * (1 - E2) + h) * s];
}

/** ECEF to east, north, up at a place. */
export function ecefToEnu({ lat, lon }) {
  const sp = Math.sin(lat), cp = Math.cos(lat), sl = Math.sin(lon), cl = Math.cos(lon);
  return [[-sl, cl, 0], [-sp * cl, -sp * sl, cp], [cp * cl, cp * sl, sp]];
}

/** J2000 to east, north, up at a place and time, for turning a star's direction into a place in the sky. */
export const j2000ToEnu = (ms, site, opts) => mul(ecefToEnu(site), mul(temeToEcef(ms, opts), j2000ToTeme(ms, opts)));

/* ---------- directions ---------- */

/** Azimuth from north towards east, and elevation above the horizon, of an ENU direction. */
export const azEl = (v) => ({ az: wrap(Math.atan2(v[0], v[1])), el: Math.atan2(v[2], Math.hypot(v[0], v[1])) });
export const fromAzEl = (az, el) => [Math.cos(el) * Math.sin(az), Math.cos(el) * Math.cos(az), Math.sin(el)];

export const raDec = (v) => ({ ra: wrap(Math.atan2(v[1], v[0])), dec: Math.atan2(v[2], Math.hypot(v[0], v[1])) });
export const fromRaDec = (ra, dec) => [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)];

/**
 * Where a satellite is, seen from a place. `teme` is SGP4's answer in km.
 * The subtraction happens in TEME: the place needs one turn to get there, so the
 * long road through J2000 is only needed to compare the result with stars.
 */
export function lookAt(teme, ms, site, opts) {
  const toEcef = temeToEcef(ms, opts);
  const me = apply(transpose(toEcef), siteEcef(site));
  const line = [teme[0] - me[0], teme[1] - me[1], teme[2] - me[2]];
  const range = Math.hypot(line[0], line[1], line[2]);
  const u = [line[0] / range, line[1] / range, line[2] / range];
  return { ...azEl(apply(ecefToEnu(site), apply(toEcef, u))), range, teme: u, j2000: apply(temeToJ2000(ms, opts), u) };
}

/* ---------- light ---------- */

/** The Sun's direction in the mean frame of date, good to about 0.01 degrees. */
export function sunDirection(ms) {
  const n = daysUT1(ms), g = (357.529 + 0.98560028 * n) * RAD;
  const L = (280.459 + 0.98564736 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - 3.6e-7 * n) * RAD;
  return [Math.cos(L), Math.cos(e) * Math.sin(L), Math.sin(e) * Math.sin(L)];
}

/** True when a satellite (TEME, km) is out of the Earth's shadow. The shadow is taken as a cylinder. */
export function inSunlight(teme, ms) {
  const s = sunDirection(ms), along = dot(teme, s);
  return along > 0 || Math.hypot(...cross(teme, s)) > A;
}

/**
 * The Earth's velocity over the speed of light, in J2000. Add it to a star's
 * direction to get where the star appears: up to 20.5 arcseconds away, because
 * the camera is moving. A satellite moves with the Earth, so it isn't shifted.
 */
export function earthVelocity(ms) {
  const T = centuries(ms), n = T * 36525, g = (357.529 + 0.98560028 * n) * RAD;
  const L = (280.459 + 0.98564736 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = 23.439 * RAD, k = 20.49552 * ARCSEC, ecc = 0.016708634 - 0.000042037 * T, peri = (102.93735 + 1.71946 * T) * RAD;
  const s = Math.sin(L) - ecc * Math.sin(peri), c = Math.cos(L) - ecc * Math.cos(peri);
  const v = [k * s, -k * Math.cos(e) * c, -k * Math.sin(e) * c];
  return apply(transpose(chain(temeSteps(ms).slice(0, 3))), v);
}
export const aberrate = (u, v) => unit([u[0] + v[0], u[1] + v[1], u[2] + v[2]]);

/* ---------- the camera ---------- */

/**
 * J2000 to camera, from where the lens points (ra, dec) and which way up it is.
 * `roll` runs from celestial north to the top of the picture, towards east: what
 * plate solvers call "up is so many degrees east of north". Looking out at the
 * sky with north up, east is on the left, so a positive roll leans the camera
 * left. It is a 3-2-3 sequence: ra, 90° − dec, −90° − roll.
 */
export const cameraQ = (ra, dec, roll) => mul(M3(-Math.PI / 2 - roll), mul(M2(Math.PI / 2 - dec), M3(ra)));

/** The other way: where a camera attitude points, and its roll. */
export function pointingOf(Q) {
  const { ra, dec } = raDec(Q[2]);
  // the top of the picture is −y; measure it from north, towards east
  const north = [-Math.sin(dec) * Math.cos(ra), -Math.sin(dec) * Math.sin(ra), Math.cos(dec)], east = [-Math.sin(ra), Math.cos(ra), 0];
  return { ra, dec, roll: wrap(Math.atan2(-dot(Q[1], east), -dot(Q[1], north))) };
}

/** A lens: focal length f and centre (cx, cy) in pixels, and k1, how much the edges bow. */
export function project(lens, c) {
  if (c[2] <= 1e-6) return null; // behind the camera
  const x = c[0] / c[2], y = c[1] / c[2], bow = 1 + (lens.k1 || 0) * (x * x + y * y);
  if (bow < 0.4) return null; // far outside the picture the bow formula folds back on itself
  return [lens.cx + lens.f * x * bow, lens.cy + lens.f * y * bow];
}

/** A pixel back to a direction in camera axes. */
export function rayOf(lens, px, py) {
  const dx = (px - lens.cx) / lens.f, dy = (py - lens.cy) / lens.f, k = lens.k1 || 0;
  let x = dx, y = dy;
  if (k) for (let i = 0; i < 8; i++) { const bow = 1 + k * (x * x + y * y); x = dx / bow; y = dy / bow; }
  return unit([x, y, 1]);
}
