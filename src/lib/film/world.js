/**
 * world.js: the orbit, the places and the Sun behind a film. Everything is in one inertial frame, the mean
 * equator and equinox of date (TEME), in kilometers and milliseconds UTC. The Earth is a sphere here, because
 * the picture wrapped around it is.
 */
import { cross, dot, gmst, sunDirection, unit } from "../frames.js";
import { RAD } from "../attitude.js";

export const RE = 6378.137, MU = 398600.4418, SPIN = 7.292115e-5; // km, km³/s², rad/s
export const ORBIT = { alt: 500, inc: 97.4 }; // an example orbit, the kind most CubeSats ride to
export const TAU = 2 * Math.PI;

export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const mix = (a, b, x) => a + (b - a) * x;
/** 0 to 1 with no speed and no acceleration at either end. Its fastest point is 1.875 times the average. */
export const ease = (x) => { const u = clamp(x); return u * u * u * (10 + u * (6 * u - 15)); };
export const PEAK = 1.875;
/** Turn v about the unit vector k. */
export const spin = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), d = dot(k, v) * (1 - c), x = cross(k, v); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; };
/** From one direction to another along the shortest arc. */
export const arc = (a, b, x) => {
  const c = clamp(dot(a, b), -1, 1), w = Math.acos(c);
  if (w < 1e-7) return a;
  const k = cross(a, b), n = len(k);
  return unit(spin(a, n > 1e-9 ? scale(k, 1 / n) : unit(cross(a, Math.abs(a[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])), w * x));
};

/** A circular orbit. `node` in radians, `u` the angle from the ascending node at `ms`. */
export function makeOrbit({ ms, node, u, alt = ORBIT.alt, inc = ORBIT.inc }) {
  const i = inc * RAD, a = RE + alt, n = Math.sqrt(MU / a ** 3);
  const P = [Math.cos(node), Math.sin(node), 0], W = [Math.sin(node) * Math.sin(i), -Math.cos(node) * Math.sin(i), Math.cos(i)], Y = cross(W, P);
  const angle = (t) => u + n * t;
  const up = (t) => { const x = angle(t), c = Math.cos(x), s = Math.sin(x); return [P[0] * c + Y[0] * s, P[1] * c + Y[1] * s, P[2] * c + Y[2] * s]; };
  const ahead = (t) => { const x = angle(t), c = -Math.sin(x), s = Math.cos(x); return [P[0] * c + Y[0] * s, P[1] * c + Y[1] * s, P[2] * c + Y[2] * s]; };
  const sun = unit(sunDirection(ms)); // it moves 0.04 degrees an hour, so one direction does for a film
  return {
    ms, node, u, a, n, period: TAU / n, normal: W, sun,
    /** t is seconds from ms, everywhere below */
    date: (t) => ms + t * 1000, angle, up, ahead, pos: (t) => scale(up(t), a), speed: a * n,
    lit: (t) => { const r = up(t), k = dot(r, sun); return k > 0 || Math.sqrt(1 - k * k) * a > RE; },
    spin: (t) => gmst(ms) + SPIN * t,
  };
}

/** Where a place on the ground is, in the inertial frame, on a sphere. lat and lon in degrees. */
export const placeAt = (orbit, p, t, h = 0) => { const L = orbit.spin(t) + p.lon * RAD, b = p.lat * RAD, r = RE + h; return [r * Math.cos(b) * Math.cos(L), r * Math.cos(b) * Math.sin(L), r * Math.sin(b)]; };
/** How high the spacecraft stands in that place's sky, in degrees, and how far away it is. */
export function heightFrom(orbit, p, t) {
  const g = placeAt(orbit, p, t), d = add(orbit.pos(t), g, -1), r = len(d);
  return { el: Math.asin(clamp(dot(d, g) / r / RE, -1, 1)) / RAD, range: r };
}
/** Is the straight line from a to b clear of the Earth? */
export function clear(a, b) {
  const d = add(b, a, -1), L = len(d), u = scale(d, 1 / L), k = -dot(a, u);
  if (k <= 0 || k >= L) return true;
  return len(add(a, u, k)) > RE * 0.9995;
}

/** Real places. The stations are real ground stations, apart from Daytona Beach. */
export const TARGETS = [
  { id: "manicouagan", name: "Manicouagan Crater", lat: 51.4, lon: -68.7 },
  { id: "bahamas", name: "The Bahamas", lat: 24.4, lon: -77.4 },
  { id: "galapagos", name: "Galápagos Islands", lat: -0.6, lon: -90.8 },
  { id: "nile", name: "Nile Delta", lat: 30.9, lon: 31.1 },
  { id: "richat", name: "Richat Structure", lat: 21.13, lon: -11.4 },
  { id: "himalaya", name: "Himalayas", lat: 28.2, lon: 86.6 },
  { id: "andes", name: "Atacama Desert", lat: -23.6, lon: -69.2 },
  { id: "alps", name: "The Alps", lat: 46.2, lon: 9.2 },
  { id: "reef", name: "Great Barrier Reef", lat: -18.3, lon: 147.2 },
];
export const STATIONS = [
  { id: "daytona", name: "Daytona Beach", lat: 29.19, lon: -81.05 },
  { id: "svalbard", name: "Svalbard", lat: 78.23, lon: 15.39 },
  { id: "fairbanks", name: "Fairbanks", lat: 64.86, lon: -147.85 },
  { id: "wallops", name: "Wallops Island", lat: 37.93, lon: -75.48 },
  { id: "kiruna", name: "Kiruna", lat: 67.86, lon: 20.96 },
  { id: "santiago", name: "Santiago", lat: -33.15, lon: -70.67 },
  { id: "hartebeesthoek", name: "Hartebeesthoek", lat: -25.89, lon: 27.69 },
  { id: "canberra", name: "Canberra", lat: -35.4, lon: 148.98 },
];
/** Bright stars to look at: right ascension and declination in degrees, J2000. */
export const LOOK_AT = [
  { id: "sirius", name: "Sirius", ra: 101.287, dec: -16.716 },
  { id: "vega", name: "Vega", ra: 279.234, dec: 38.784 },
  { id: "betelgeuse", name: "Betelgeuse", ra: 88.793, dec: 7.407 },
  { id: "polaris", name: "Polaris", ra: 37.955, dec: 89.264 },
];
