/**
 * exif.js: what a camera wrote inside a JPEG: when, where, how long the shutter
 * was open, which lens, and which way the compass said it was facing. It reads
 * the file in the browser and sends nothing anywhere.
 */

const SIZE = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8];
const MAIN = { 0x010f: "make", 0x0110: "model", 0x0112: "orientation", 0x8769: "exif", 0x8825: "gps" };
const EXIF = {
  0x829a: "exposure", 0x829d: "aperture", 0x8827: "iso", 0x9003: "taken", 0x9011: "offset", 0x9291: "subsec",
  0x920a: "focal", 0xa405: "focal35", 0xa404: "zoom", 0xa434: "lens",
};
const GPS = { 1: "latRef", 2: "lat", 3: "lonRef", 4: "lon", 5: "altRef", 6: "alt", 7: "time", 16: "dirRef", 17: "dir", 29: "date" };

/** @param buffer ArrayBuffer of the file. Returns {} when there is nothing to read. */
export function readExif(buffer) {
  const d = new DataView(buffer);
  if (d.byteLength < 12 || d.getUint16(0) !== 0xffd8) return {};
  let p = 2;
  while (p + 4 < d.byteLength) {
    const mark = d.getUint16(p), len = d.getUint16(p + 2);
    if ((mark & 0xff00) !== 0xff00 || mark === 0xffda) return {};
    if (mark === 0xffe1 && d.getUint32(p + 4) === 0x45786966) { try { return tidy(tables(d, p + 10)); } catch { return {}; } }
    p += 2 + len;
  }
  return {};
}

function tables(d, base) {
  const le = d.getUint16(base) === 0x4949, u16 = (o) => d.getUint16(o, le), u32 = (o) => d.getUint32(o, le);
  const read = (at, names) => {
    const out = {}, n = u16(base + at);
    for (let i = 0; i < n; i++) {
      const e = base + at + 2 + 12 * i, name = names[u16(e)], type = u16(e + 2), count = u32(e + 4);
      if (!name || !SIZE[type] || count > 4096) continue;
      const o = SIZE[type] * count > 4 ? base + u32(e + 8) : e + 8;
      if (type === 2) { let s = ""; for (let k = 0; k < count && d.getUint8(o + k); k++) s += String.fromCharCode(d.getUint8(o + k)); out[name] = s.trim(); continue; }
      const one = (k) => {
        const q = o + SIZE[type] * k;
        if (type === 3) return u16(q);
        if (type === 4) return u32(q);
        if (type === 5) return u32(q) / u32(q + 4);
        if (type === 10) return d.getInt32(q, le) / d.getInt32(q + 4, le);
        if (type === 9) return d.getInt32(q, le);
        return d.getUint8(q);
      };
      out[name] = count === 1 ? one(0) : Array.from({ length: count }, (_, k) => one(k));
    }
    return out;
  };
  const main = read(u32(base + 4), MAIN);
  return { ...main, exif: main.exif ? read(main.exif, EXIF) : {}, gps: main.gps ? read(main.gps, GPS) : {} };
}

const good = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);

function tidy({ make, model, exif: x, gps: g }) {
  const dms = (v, ref, neg) => (Array.isArray(v) && v.every(Number.isFinite) ? (v[0] + v[1] / 60 + v[2] / 3600) * (ref === neg ? -1 : 1) : null);
  const out = {
    camera: model ? (make && !model.toLowerCase().startsWith(make.toLowerCase()) ? `${make} ${model}` : model) : null, lens: x.lens || null,
    exposure: good(x.exposure), aperture: good(x.aperture), iso: good(Array.isArray(x.iso) ? x.iso[0] : x.iso), focal: good(x.focal),
    focal35: good(x.focal35) || null, zoom: good(x.zoom) || null, lat: dms(g.lat, g.latRef, "S"), lon: dms(g.lon, g.lonRef, "W"),
    alt: good(g.alt) === null ? null : g.alt * (g.altRef === 1 ? -1 : 1), compass: good(g.dir), magnetic: g.dirRef === "M", taken: null, utc: false,
  };
  const t = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(x.taken || "");
  if (t) {
    const [y, mo, day, h, mi, s] = t.slice(1).map(Number), off = /^([+-])(\d\d):(\d\d)$/.exec(x.offset || "");
    const ms = Date.UTC(y, mo - 1, day, h, mi, s) + (x.subsec ? Number(`0.${x.subsec.replace(/\D/g, "")}`) * 1000 || 0 : 0);
    // without an offset the camera's clock could be in any time zone, so say so instead of guessing
    out.taken = off ? ms - (off[1] === "-" ? -1 : 1) * (Number(off[2]) * 60 + Number(off[3])) * 60000 : ms;
    out.utc = !!off;
    // the satellites that gave the position also gave the time, to the second
    const gd = /^(\d{4}):(\d\d):(\d\d)$/.exec(g.date || "");
    if (!off && gd && Array.isArray(g.time)) { out.taken = Date.UTC(+gd[1], gd[2] - 1, +gd[3], g.time[0], g.time[1]) + g.time[2] * 1000; out.utc = true; }
  }
  return out;
}

/** The focal length in pixels, from the "35 mm equivalent" that phones write. Cameras compare diagonals: 35 mm film's is 43.27 mm. */
export const focalPixels = (exif, w, h) => (exif.focal35 ? (exif.focal35 / 43.27) * Math.hypot(w, h) : null);
