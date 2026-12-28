/**
 * skyreport.js: one photo's results as CSV, to open in a spreadsheet or MATLAB.
 * One row per satellite that crossed the picture. Directions are in J2000, and
 * pixels count from the top left corner of the picture at the size it was read.
 */
import { pointingOf, raDec } from "./frames.js";
import { RAD } from "./attitude.js";

const COLUMNS = [
  "photo", "width_px", "height_px", "middle_utc", "exposure_s", "latitude_deg", "longitude_deg", "height_km",
  "ra_deg", "dec_deg", "roll_deg", "focal_px", "bow_k1", "stars_matched", "fit_px",
  "satellite", "catalogue_number", "orbit_epoch_utc", "range_km", "sunlit", "orbit_x_px", "orbit_y_px",
  "streak_x_px", "streak_y_px", "streak_ra_deg", "streak_dec_deg", "side_arcsec", "along_s",
];
const cell = (v) => { const s = v === null || v === undefined ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const put = (v, p) => (Number.isFinite(v) ? v.toFixed(p) : "");
const utc = (ms) => (Number.isFinite(ms) ? new Date(ms).toISOString() : "");

/** @param sats  what crossed, each with `off` from measure(), or null */
export function toCsv({ name, w, h, open, seconds, place }, { Q, lens, matches, rms }, sats) {
  const aim = pointingOf(Q), mid = Number.isFinite(open) ? open + seconds * 500 : NaN;
  const photo = [name, w, h, utc(mid), put(seconds, 3), put(place?.lat, 5), put(place?.lon, 5), put(place?.h, 3), put(aim.ra / RAD, 5), put(aim.dec / RAD, 5), put(aim.roll / RAD, 5), put(lens.f, 2), put(lens.k1, 5), matches.length, put(rms, 3)];
  const rows = (sats.length ? sats : [null]).map((s) => {
    if (!s) return [...photo, ...COLUMNS.slice(photo.length).map(() => "")];
    const { off, mid: m } = s, d = off && raDec(off.j2000);
    return [...photo, s.sat.name, s.sat.id, utc(s.sat.epoch), put(m.range, 2), m.lit ? 1 : 0, put(m.px?.[0], 2), put(m.px?.[1], 2), put(off?.spot.x, 2), put(off?.spot.y, 2), put(d && d.ra / RAD, 5), put(d && d.dec / RAD, 5), put(off && (off.side / RAD) * 3600, 1), put(off && off.time === null ? NaN : off?.time, 3)];
  });
  return `${[COLUMNS, ...rows].map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;
}
