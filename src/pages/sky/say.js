/* Numbers and directions in words, for the Sky page. */
import { RAD } from "../../lib/attitude.js";
import { fmt } from "../../lib/format.js";

const WINDS = ["north", "north-north-east", "north-east", "east-north-east", "east", "east-south-east", "south-east", "south-south-east", "south", "south-south-west", "south-west", "west-south-west", "west", "west-north-west", "north-west", "north-north-west"];
const SHORT = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
const wind = (az) => Math.round((((az / RAD) % 360) + 360) / 22.5) % 16;
export const compass = (az) => WINDS[wind(az)];
export const compassShort = (az) => SHORT[wind(az)];

export const degs = (rad, p = 1) => `${fmt(rad / RAD, p)}°`;
/** Right ascension the way star maps write it. */
export const hms = (ra) => { const s = Math.round((((ra / RAD / 15) % 24) + 24) % 24 * 3600) % 86400; return `${Math.floor(s / 3600)}h ${String(Math.floor(s / 60) % 60).padStart(2, "0")}m ${String(s % 60).padStart(2, "0")}s`; };

/** A small angle in whatever unit reads best. */
export function smallAngle(rad) {
  const s = Math.abs(rad) / RAD * 3600;
  if (s < 9.95) return `${fmt(s, 1)}″`;
  if (s < 99.5) return `${Math.round(s)}″`;
  if (s < 600) return `${fmt(s / 60, 1)}′`;
  return `${fmt(s / 3600, s < 36000 ? 2 : 1)}°`;
}

const two = (n) => String(n).padStart(2, "0");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const part = (ms, utc) => { const d = new Date(ms); return (k) => d[`get${utc ? "UTC" : ""}${k}`](); };
/** 18:30:20, in this browser's time zone or in UTC. */
export function timeOnly(ms, utc = false, seconds = true) {
  const g = part(ms, utc);
  return `${two(g("Hours"))}:${two(g("Minutes"))}${seconds ? `:${two(g("Seconds"))}` : ""}${utc ? " UTC" : ""}`;
}
/** Dec 27, 2026 */
export function dayOf(ms, utc = false) {
  const g = part(ms, utc);
  return `${MONTHS[g("Month")]} ${g("Date")}, ${g("FullYear")}`;
}
/** Dec 27, 2026, 18:30:20 */
export const moment = (ms, utc = false, seconds = true) => `${dayOf(ms, utc)}, ${timeOnly(ms, utc, seconds)}`;

/** 95 -> "1 min 35 s", 7400 -> "2 h 3 min" */
export function howLong(s) {
  const t = Math.max(0, Math.round(s));
  if (t < 60) return `${t} s`;
  if (t < 3600) return `${Math.floor(t / 60)} min${t % 60 ? ` ${t % 60} s` : ""}`;
  if (t < 172800) return `${Math.floor(t / 3600)} h${Math.floor(t / 60) % 60 ? ` ${Math.floor(t / 60) % 60} min` : ""}`;
  return `${Math.round(t / 86400)} days`;
}
export const age = (s) => (s < 5400 ? `${Math.max(1, Math.round(s / 60))} minutes` : s < 129600 ? `${Math.round(s / 3600)} hours` : `${Math.round(s / 86400)} days`);
