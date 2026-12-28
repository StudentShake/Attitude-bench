/**
 * satellites.js: read public orbit files and work out where each satellite is.
 *
 * SGP4 itself comes from satellite.js. It is a formula, not a simulation: give
 * it a time and it answers directly, so thousands of satellites cost very
 * little. Its answers are in TEME; frames.js takes them from there.
 */
import { twoline2satrec, json2satrec, sgp4, alpha5ToNumber } from "satellite.js";
import { apply, azEl, between, dot, ecefToEnu, inSunlight, j2000ToTeme, project, rayOf, siteEcef, sunDirection, temeToEcef } from "./frames.js";
import { mul, transpose, RAD } from "./attitude.js";

const MINUTE = 60000;

/* ---------- reading files ---------- */

/** One line of CSV into its fields, quotes allowed. */
function fields(line) {
  const out = [];
  let cur = "", quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) { if (c !== '"') cur += c; else if (line[i + 1] === '"') { cur += c; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ",") { out.push(cur); cur = ""; } else cur += c;
  }
  out.push(cur);
  return out;
}

const NUMBERS = ["MEAN_MOTION", "ECCENTRICITY", "INCLINATION", "RA_OF_ASC_NODE", "ARG_OF_PERICENTER", "MEAN_ANOMALY", "BSTAR", "MEAN_MOTION_DOT", "MEAN_MOTION_DDOT", "NORAD_CAT_ID"];
const NEEDED = NUMBERS.slice(0, 6);

function fromOmm(o) {
  const n = { ...o };
  for (const k of NUMBERS) n[k] = o[k] === undefined || o[k] === "" ? (NEEDED.includes(k) ? NaN : 0) : Number(o[k]);
  if (!n.EPOCH || NEEDED.some((k) => !Number.isFinite(n[k]))) return null;
  // a trailing Z or a time without a fraction are both fine; the reader wants neither missing digits nor the Z
  n.EPOCH = String(n.EPOCH).trim().replace(" ", "T").replace(/Z$/, "");
  return { name: String(o.OBJECT_NAME || "").trim() || `Object ${n.NORAD_CAT_ID}`, id: n.NORAD_CAT_ID, rec: json2satrec(n) };
}

/** The last digit of a TLE line is the sum of its digits, with a minus sign counting as one. */
export function tleChecksum(line) {
  let s = 0;
  for (let i = 0; i < 68; i++) { const c = line[i]; if (c >= "0" && c <= "9") s += +c; else if (c === "-") s++; }
  return s % 10;
}

function fromTle(name, a, b) {
  if (a.length < 69 || b.length < 69 || a.slice(2, 7) !== b.slice(2, 7)) return null;
  if (tleChecksum(a) !== +a[68] || tleChecksum(b) !== +b[68]) return null;
  const id = alpha5ToNumber(a.slice(2, 7));
  return { name: name || `Object ${id}`, id, rec: twoline2satrec(a, b) };
}

/**
 * Read an orbit file: TLE, TLE with names (3LE), or the newer OMM data as CSV or
 * JSON. TLEs hold five characters of catalogue number, so objects numbered above
 * 99999 are only complete in CSV and JSON.
 */
export function readOrbits(text) {
  const sats = [], t = text.replace(/^\uFEFF/, "").trim();
  let skipped = 0, format = "";
  const take = (s) => { if (s && !s.rec.error) sats.push({ ...s, epoch: (s.rec.jdsatepoch - 2440587.5) * 86400000 }); else skipped++; };
  if (t[0] === "[" || t[0] === "{") {
    format = "JSON";
    let data;
    try { data = JSON.parse(t); } catch { return { sats, skipped, format: "" }; }
    for (const o of Array.isArray(data) ? data : [data]) take(fromOmm(o));
  } else {
    const lines = t.split(/\r?\n/);
    if (/(^|,)"?MEAN_MOTION"?(,|$)/.test(lines[0])) {
      format = "CSV";
      const head = fields(lines[0]).map((h) => h.trim());
      for (const line of lines.slice(1)) {
        if (!line.trim()) continue;
        const f = fields(line);
        take(fromOmm(Object.fromEntries(head.map((h, i) => [h, f[i]]))));
      }
    } else {
      for (let i = 0; i + 1 < lines.length; i++) {
        const a = lines[i].trimEnd(), b = lines[i + 1].trimEnd();
        if (!/^1 /.test(a) || !/^2 /.test(b)) continue;
        const above = i > 0 ? lines[i - 1].trim() : "";
        take(fromTle(/^[12] .{60,}$/.test(above) ? "" : above.replace(/^0 /, ""), a, b));
        i++;
      }
      if (sats.length || skipped) format = "TLE";
    }
  }
  return { sats, skipped, format };
}

/* ---------- where things are ---------- */

/** Position (km) and velocity (km/s) in TEME, or null when the orbit no longer makes sense at this time. */
export function stateAt(sat, ms) {
  const s = sgp4(sat.rec, (ms - sat.epoch) / MINUTE);
  if (!s || !s.position || !Number.isFinite(s.position.x)) return null;
  const { position: p, velocity: v } = s;
  return { r: [p.x, p.y, p.z], v: [v.x, v.y, v.z] };
}

/** Everything about a place and a time that is the same for every satellite, worked out once. */
export function sightline(ms, site, opts) {
  const toEcef = temeToEcef(ms, opts), toTeme = transpose(toEcef);
  const enu = mul(ecefToEnu(site), toEcef);
  return { ms, enu, me: apply(toTeme, siteEcef(site)), j2000: transpose(j2000ToTeme(ms, opts)) };
}

/** Where a satellite is from there, or null when it is below `minEl` (radians). */
export function seen(sat, line, minEl = 0) {
  const s = stateAt(sat, line.ms);
  if (!s) return null;
  const d = [s.r[0] - line.me[0], s.r[1] - line.me[1], s.r[2] - line.me[2]];
  const up = dot(line.enu[2], d), range = Math.hypot(d[0], d[1], d[2]);
  if (up < range * Math.sin(minEl)) return null;
  const u = [d[0] / range, d[1] / range, d[2] / range];
  return { sat, range, r: s.r, v: s.v, teme: u, ...azEl(apply(line.enu, u)), lit: inSunlight(s.r, line.ms) };
}

/** Every satellite above the horizon now, highest first. */
export function above(sats, ms, site, { minEl = 0, ...opts } = {}) {
  const line = sightline(ms, site, opts), out = [];
  for (const s of sats) { const a = seen(s, line, minEl); if (a) out.push(a); }
  return out.sort((a, b) => b.el - a.el);
}

/** How high the Sun is. Satellites show up once it is about 6° below the horizon. */
export function sunHeight(ms, site) {
  return azEl(apply(mul(ecefToEnu(site), temeToEcef(ms)), sunDirection(ms))).el;
}

/**
 * The next time a satellite climbs above `minEl`: when it rises, peaks and sets,
 * and whether it can be seen then (it is in sunlight and the sky is dark).
 */
export function nextPass(sat, from, site, { minEl = 10 * RAD, hours = 24, step = 30 } = {}) {
  const height = (ms) => { const s = seen(sat, sightline(ms, site), -Math.PI / 2); return s ? s.el - minEl : -1; };
  const cross = (a, b) => { // the moment the height changes sign between a and b
    let lo = a, hi = b; const rising = height(b) > 0;
    while (hi - lo > 200) { const m = (lo + hi) / 2; if ((height(m) > 0) === rising) hi = m; else lo = m; }
    return hi;
  };
  const end = from + hours * 3600000, dt = step * 1000;
  let t = from, up = height(t) > 0, rise = up ? from : null;
  while (!up && t < end) { t += dt; up = height(t) > 0; if (up) rise = cross(t - dt, t); }
  if (rise === null) return null;
  let best = rise, top = height(rise);
  while (up && t < end) { t += dt; const h = height(t); if (h > top) { top = h; best = t; } up = h > 0; }
  const set = up ? null : cross(t - dt, t); // null: still up at the end, like a geostationary satellite
  let a = Math.max(rise, best - dt), b = Math.min(set ?? end, best + dt);
  while (b - a > 200) { const m = (a + b) / 2, n = m + 50; if (height(n) > height(m)) a = m; else b = m; }
  const peak = (a + b) / 2, view = (ms) => seen(sat, sightline(ms, site), -Math.PI / 2);
  const dark = sunHeight(peak, site) < -6 * RAD, p = view(peak);
  return { rise, peak, set, atRise: view(rise), atPeak: p, atSet: set === null ? null : view(set), dark, visible: dark && p.lit };
}

/* ---------- satellites in a picture ---------- */

/**
 * Which satellites cross a picture, and where. `Q` is J2000 to camera and `lens`
 * the camera's, both from the star tracker. The whole catalogue is checked once,
 * at the middle of the exposure; only what is near the picture is followed from
 * the shutter opening to it closing.
 */
export function inPicture(sats, { Q, lens, w, h }, open, seconds, site, { minEl = 0, steps = 16, opts } = {}) {
  const at = (ms) => { const line = sightline(ms, site, opts); return { line, toCam: mul(Q, line.j2000) }; };
  const mid = at(open + seconds * 500), out = [];
  const spare = Math.max(w, h) * 0.25;
  const near = (p, m) => p && p[0] > -m && p[1] > -m && p[0] < w + m && p[1] < h + m;
  const place = (sat, when) => { const s = seen(sat, when.line, minEl); return s && { ...s, px: project(lens, apply(when.toCam, s.teme)) }; };
  let track = null;
  for (const sat of sats) {
    const m = place(sat, mid);
    if (!m || !m.px) continue;
    // a satellite can enter late: allow for how far it moves in half the exposure
    const speed = Math.hypot(m.v[0], m.v[1], m.v[2]) / m.range;
    if (!near(m.px, spare + speed * seconds * lens.f)) continue;
    track ||= Array.from({ length: steps + 1 }, (_, i) => at(open + (seconds * 1000 * i) / steps));
    const path = track.map((when) => place(sat, when)?.px ?? null);
    if (!path.some((p) => near(p, 0))) continue;
    out.push({ sat, mid: m, path, age: Math.abs(open - sat.epoch) / 86400000 });
  }
  return out.sort((a, b) => a.mid.range - b.mid.range);
}

/**
 * How far each satellite's streak is from where its orbit puts it.
 *
 * `spots` are what the star tracker found and couldn't match to a star. A miss
 * has two parts. Sideways is an angle. Along the track is a time, because a clock
 * that is out and a satellite that is early look the same; ahead is positive.
 *
 * Returns one entry per crossing: { spot, side, time, j2000 }, or null when no
 * streak near it has the right slope and length. `time` is null when the streak
 * runs off the picture, since its middle is then unknown.
 */
export function measure(crossings, spots, { Q, lens }, open, seconds, site, { reach = 20, wide = 1 * RAD, opts } = {}) {
  const mid = open + seconds * 500, seenAt = new Map();
  const at = (sat, t) => { // where the satellite is in the camera's own axes, t seconds from the middle of the exposure
    const k = Math.round(t * 1000);
    if (!seenAt.has(k)) { const line = sightline(mid + k, site, opts); seenAt.set(k, { line, toCam: mul(Q, line.j2000) }); }
    const w = seenAt.get(k), s = seen(sat, w.line, -Math.PI / 2);
    return s && apply(w.toCam, s.teme);
  };
  const pairs = [];
  crossings.forEach((c, i) => {
    const half = seconds / 2, a = at(c.sat, -half), b = at(c.sat, half), pa = a && project(lens, a), pb = b && project(lens, b);
    if (!pa || !pb) return;
    const long = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]), slope = Math.atan2(pb[1] - pa[1], pb[0] - pa[0]);
    if (long < 6) return; // it hardly moves, so it looks like a star
    for (const spot of spots) {
      const drawn = Math.sqrt(Math.max(0, spot.long ** 2 - spot.wide ** 2) * 12); // an even line of length L spreads by L / √12
      if (drawn < 4 || Math.abs(Math.sin(spot.tilt - slope)) > 0.2 || drawn > long * 1.5 || (!spot.edge && drawn < long * 0.6)) continue;
      const u = rayOf(lens, spot.x, spot.y), miss = (t) => { const v = at(c.sat, t); return v ? between(u, v) : 9; };
      let t = 0, least = miss(0);
      for (let k = -reach; k <= reach; k++) { const m = miss(k); if (m < least) { least = m; t = k; } }
      let lo = t - 1, hi = t + 1;
      while (hi - lo > 0.002) { const x = lo + (hi - lo) / 3, y = hi - (hi - lo) / 3; if (miss(x) < miss(y)) hi = y; else lo = x; }
      t = (lo + hi) / 2; least = miss(t);
      if (least > wide || Math.abs(t) > reach) continue;
      pairs.push({ i, spot, side: least, time: spot.edge ? null : t, cost: least / (0.2 * RAD) + Math.abs(t) / 5, j2000: apply(transpose(Q), u) });
    }
  });
  const out = crossings.map(() => null), used = new Set();
  for (const p of pairs.sort((x, y) => x.cost - y.cost)) if (!out[p.i] && !used.has(p.spot)) { out[p.i] = { spot: p.spot, side: p.side, time: p.time, j2000: p.j2000 }; used.add(p.spot); }
  return out;
}
