/* The Sky page's numbers. The reference file was made by other people's software (ERFA, Skyfield), so agreeing
   with it means two separate programs got the same answer. */
import fs from "node:fs";
import { DEG, M2, M3, RAD, mul, transpose } from "./attitude.js";
import * as F from "./frames.js";
import * as S from "./satellites.js";
import { toCsv } from "./skyreport.js";
import { asSeen, findStars, solveAttitude } from "./startracker.js";
import { takePhoto, toGrey } from "./skyphoto.js";
import { focalPixels, readExif } from "./exif.js";
import { constellation, figures, starName, starTable } from "../data/stars.js";
import { SAMPLE } from "../data/orbits.js";

const REF = JSON.parse(fs.readFileSync(new URL("./sky.reference.json", import.meta.url), "utf8"));
const EXIF = "/9j/4QGYRXhpZgAATU0AKgAAAAgABAEPAAIAAAAIAAAAPgEQAAIAAAAJAAAARodpAAQAAAABAAAAUIglAAQAAAABAAAA6gAAAABFeGFtcGxlAFBob25lIDEyAAAACIKaAAUAAAABAAAAtoKdAAUAAAABAAAAvognAAMAAAABDIAAAJADAAIAAAAUAAAAxpARAAIAAAAHAAAA2pIKAAUAAAABAAAA4pKRAAIAAAAEMjUwAKQFAAMAAAABABgAAAAAAAAAAAAEAAAAAQAAAAkAAAAFMjAyNjoxMjoyOSAwNjozMToxOAAtMDU6MDAAAAAAADkAAAAKAAgAAQACAAAAAk4AAAAAAgAFAAAAAwAAAVAAAwACAAAAAlcAAAAABAAFAAAAAwAAAWgABQABAAAAAQAAAAAABgAFAAAAAQAAAYAAEAACAAAAAlQAAAAAEQAFAAAAAQAAAYgAAAAAAAAAHQAAAAEAAAALAAAAAQAAAfUAAAAZAAAAUQAAAAEAAAACAAAAAQAABaYAAAAZAAAABAAAAAEAAATHAAAABf/aAAL/2Q==";

let n = 0, bad = 0;
const ok = (yes, what) => { n++; if (!yes) { bad++; if (bad < 30) console.error("FAIL", what); } };
const near = (a, b, tol, what) => ok(Math.abs(a - b) <= tol, `${what}: ${a}, should be ${b} (within ${tol})`);
const SEC = RAD / 3600, dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

/* ---------- frames, against ERFA ---------- */

for (const r of REF.frames) {
  const T = F.centuries(r.ms), nu = F.nutation(T), Q = F.j2000ToTeme(r.ms), back = F.temeToJ2000(r.ms);
  near(nu.dpsi / SEC, r.dpsi, 1e-9, `nutation in longitude, ${r.utc}`);
  near(nu.deps / SEC, r.deps, 1e-9, `nutation in tilt, ${r.utc}`);
  near(F.gmst(r.ms, r.dut1), r.gmst, 1e-10, `sidereal time, ${r.utc}`);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    near(Q[i][j], r.q[i][j], 2e-15, `J2000 to TEME [${i}][${j}], ${r.utc}`);
    near(mul(Q, back)[i][j], i === j ? 1 : 0, 1e-15, `there and back [${i}][${j}], ${r.utc}`);
  }
  const steps = F.temeSteps(r.ms);
  ok(steps.length === 7 && steps.filter((s) => s.why === "precession").length === 3 && steps.filter((s) => s.why === "nutation").length === 3, "seven turns");
}
for (const p of REF.places) ok(dist(F.siteEcef({ lat: p.lat * RAD, lon: p.lon * RAD, h: p.h }), p.ecef) < 1e-6, `place ${p.lat}, ${p.lon} is within a millimetre`);

/* Vallado's worked example (AIAA 2006-6753, appendix C): one satellite at one moment, in three frames */
{
  const ms = Date.UTC(2004, 3, 6, 7, 51, 28) + 386.009, o = { dut1: -0.4399619, xp: -0.140682 * SEC, yp: 0.333309 * SEC };
  const teme = F.apply(F.ecefToTeme(ms, o), [-1033.479383, 7901.2952754, 6380.3565958]);
  ok(dist(teme, [5094.1801621, 6127.6446505, 6380.3445327]) < 2e-5, `Vallado's TEME within 2 cm: ${teme}`);
  ok(dist(F.apply(F.temeToJ2000(ms), teme), [5102.5096, 6123.01152, 6378.1363]) < 1e-4, "Vallado's J2000 within 10 cm");
  ok(dist(F.apply(F.temeToEcef(ms, o), teme), [-1033.479383, 7901.2952754, 6380.3565958]) < 1e-9, "and back to the ground");
}

/* ---------- satellites, against Skyfield ---------- */

const KSC = { lat: 28.5728 * RAD, lon: -80.649 * RAD, h: 0.003 }, { sats, skipped, format } = S.readOrbits(SAMPLE), by = new Map(sats.map((s) => [s.id, s]));
ok(sats.length === 56 && skipped === 0 && format === "TLE", `the sample: ${sats.length} satellites, ${skipped} left out`);
ok(by.get(25544).name === "ISS (ZARYA)", "names come from the line above");
for (const [id, ms, dut1, x, y, z, az, el, range, ra, dec] of REF.satellites.rows) {
  const s = S.stateAt(by.get(id), ms), l = F.lookAt(s.r, ms, KSC, { dut1 }), v = S.seen(by.get(id), S.sightline(ms, KSC, { dut1 }), -Math.PI / 2);
  ok(dist(s.r, [x, y, z]) < 0.0005, `${id}: SGP4 within half a metre`);
  ok(F.between(F.fromAzEl(l.az, l.el), F.fromAzEl(az, el)) < 0.1 * SEC, `${id}: where to look, within a tenth of an arcsecond`);
  near(l.range, range, 0.0005, `${id}: distance`);
  ok(F.between(l.j2000, F.fromRaDec(ra, dec)) < 0.1 * SEC, `${id}: among the stars, within a tenth of an arcsecond`);
  ok(Math.abs(v.el - l.el) < 1e-12 && Math.abs(v.range - l.range) < 1e-9 && F.between(v.teme, l.teme) < 1e-12, `${id}: the quick route gives the same`);
}
for (const [id, rise, peak, set, top] of REF.passes.rows) {
  const p = S.nextPass(by.get(id), REF.passes.from, KSC);
  near(p.rise, rise, 600, `${id} rises`); near(p.set, set, 600, `${id} sets`); near(p.peak, peak, 1500, `${id} is highest`); near(p.atPeak.el * DEG, top, 0.001, `${id}'s highest point`);
}
for (const [ms, ra, dec] of REF.sun.rows) ok(F.between(F.sunDirection(ms), F.fromRaDec(ra, dec)) < 0.02 * RAD, "the Sun, within a fiftieth of a degree");
for (const [ms, ra, dec, x, y, z] of REF.aberration.rows) ok(F.between(F.aberrate(F.fromRaDec(ra * RAD, dec * RAD), F.earthVelocity(ms)), [x, y, z]) < 0.15 * SEC, "starlight shifted by the Earth's speed");
{
  const all = S.above(sats, REF.satellites.rows[0][1], KSC);
  ok(all.every((a, i) => a.el > 0 && (!i || all[i - 1].el >= a.el)), "above the horizon, highest first");
  ok(F.dut1At(Date.UTC(2004, 0, 1)) === 0 && Math.abs(F.dut1At(Date.UTC(2026, 11, 28)) - 0.088) < 0.003 && F.dut1At(Date.UTC(2040, 0, 1)) === 0.113, "the Earth's clock error, and the ends of its table");
}

/* ---------- orbit files ---------- */
{
  const [name, a, b] = SAMPLE.split("\n"), two = S.readOrbits(`${a}\n${b}`), three = S.readOrbits(`0 ${name}\r\n${a}\r\n${b}\r\n`), t = REF.satellites.rows[0][1];
  ok(two.sats[0].name === "Object 3597" && three.sats[0].name === name, "without names, and with 3LE names");
  const wrong = S.readOrbits(`${name}\n${a.replace("26361.8", "26361.9")}\n${b}`);
  ok(wrong.sats.length === 0 && wrong.skipped === 1, "a changed digit fails the checksum");
  const iss = { OBJECT_NAME: 'TEST, "ONE"', OBJECT_ID: "1998-067A", EPOCH: "2026-12-27T15:16:57.428256", MEAN_MOTION: 15.50019224, ECCENTRICITY: 0.0006518, INCLINATION: 51.6323, RA_OF_ASC_NODE: 62.597, ARG_OF_PERICENTER: 173.8499, MEAN_ANOMALY: 186.2571, EPHEMERIS_TYPE: 0, CLASSIFICATION_TYPE: "U", NORAD_CAT_ID: 123456, ELEMENT_SET_NO: 999, REV_AT_EPOCH: 1, BSTAR: 0.000099677, MEAN_MOTION_DOT: 0.00005241, MEAN_MOTION_DDOT: 0 };
  const head = Object.keys(iss), csv = `${head.join(",")}\r\n${head.map((k) => (k === "OBJECT_NAME" ? '"TEST, ""ONE"""' : iss[k])).join(",")}\r\n`, truth = S.stateAt(by.get(25544), t).r;
  for (const [what, r] of [["CSV", S.readOrbits(csv)], ["JSON", S.readOrbits(JSON.stringify([iss]))], ["JSON with text for numbers", S.readOrbits(JSON.stringify([Object.fromEntries(head.map((k) => [k, String(iss[k])]))]))]]) {
    ok(r.sats.length === 1 && r.sats[0].name === 'TEST, "ONE"' && r.sats[0].id === 123456, `${what}: a six-digit number and an awkward name`);
    ok(r.sats[0] && dist(S.stateAt(r.sats[0], t).r, truth) < 0.02, `${what}: the same orbit as the TLE`);
  }
  ok(S.readOrbits("hello\nthere").sats.length === 0 && S.readOrbits("[1, 2").sats.length === 0 && S.readOrbits("").format === "", "anything else gives nothing, quietly");
  ok(S.readOrbits(JSON.stringify([{ ...iss, MEAN_MOTION: "" }])).skipped === 1, "a row with a gap is left out");
}

/* ---------- the camera ---------- */

let seed = 20261227;
const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const bell = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
for (let i = 0; i < 300; i++) {
  const ra = rnd() * 2 * Math.PI, dec = Math.asin(2 * rnd() - 1), roll = rnd() * 2 * Math.PI, Q = F.cameraQ(ra, dec, roll), p = F.pointingOf(Q);
  // the same thing from the camera to the stars: R3(180° − ra) R2(90° − dec) R3(roll − 90°)
  const back3 = mul(M3(Math.PI - ra), mul(M2(Math.PI / 2 - dec), M3(roll - Math.PI / 2)));
  ok(Q.every((r, a) => r.every((v, b) => Math.abs(v - transpose(back3)[a][b]) < 1e-12)), "a plate solution, turned round");
  // step a little from the lens direction towards the top of the picture: that is `roll` from north, towards east
  const up = F.raDec(F.unit(Q[2].map((v, k) => v - 1e-6 * Q[1][k]))), e = Math.atan2(Math.sin(up.ra - ra) * Math.cos(dec), up.dec - dec);
  ok(Math.abs(Math.sin((e - roll) / 2)) < 1e-3 || Math.abs(dec) > 1.5, "roll is measured from north towards east");
  ok(F.between(Q[2], F.fromRaDec(ra, dec)) < 1e-12 && Math.abs(Math.sin((p.roll - roll) / 2)) < 1e-7 && Math.abs(p.dec - dec) < 1e-9, "pointing there and back");
  const lens = { f: 900 + 3000 * rnd(), k1: 0.1 * (rnd() - 0.5), cx: 600, cy: 800 }, x = rnd() * 1200, y = rnd() * 1600, back = F.project(lens, F.rayOf(lens, x, y));
  ok(Math.hypot(back[0] - x, back[1] - y) < 1e-4, "a pixel to a direction and back");
}

/* ---------- the star tracker ---------- */

const NOW = Date.UTC(2026, 11, 28), cat = starTable(NOW);
ok(cat.n === 5044 && starName(0) === "Sirius" && starName(0, true) === "α CMa" && constellation("Cas") === "Cassiopeia" && figures().length === 89, "the star map");
ok(F.between([cat.v[6], cat.v[7], cat.v[8]], F.fromRaDec(213.9153 * RAD, 19.1824 * RAD)) > 55 * SEC, "Arcturus has drifted about an arcminute since 2000");
function sky({ w, h, f, k1 = 0, limit, noise = 0.3, junk = 3 }) {
  const Q = F.cameraQ(rnd() * 2 * Math.PI, Math.asin(2 * rnd() - 1), rnd() * 2 * Math.PI), lens = { f, k1, cx: w / 2, cy: h / 2 }, spots = [];
  for (let i = 0; i < cat.n && cat.mag[i] <= limit; i++) {
    const p = F.project(lens, F.apply(Q, [cat.v[3 * i], cat.v[3 * i + 1], cat.v[3 * i + 2]]));
    if (p && p[0] >= 0 && p[1] >= 0 && p[0] < w && p[1] < h && rnd() > 0.06) spots.push({ x: p[0] + bell() * noise, y: p[1] + bell() * noise, flux: 10 ** (-0.4 * (cat.mag[i] + 0.3 * bell())) });
  }
  const top = Math.max(0.01, ...spots.map((s) => s.flux));
  for (let k = 0; k < junk; k++) spots.push({ x: rnd() * w, y: rnd() * h, flux: top * 10 ** (-1.5 * rnd()) });
  return { Q, spots: spots.sort((a, b) => b.flux - a.flux) };
}
const phone = { w: 2400, h: 1800, f: 1750 };
for (const [what, o, runs, least] of [["a phone under a dark sky", { ...phone, limit: 5 }, 40, 40], ["a phone in a town", { ...phone, limit: 3 }, 40, 35], ["a lens that bows", { ...phone, k1: -0.03, limit: 4 }, 20, 20], ["ten lamps in the way", { ...phone, junk: 10, limit: 4 }, 20, 17], ["a 50 mm lens", { w: 2400, h: 1600, f: 5000, limit: 6 }, 12, 12]]) {
  let solved = 0;
  for (let k = 0; k < runs; k++) {
    const { Q, spots } = sky(o), r = solveAttitude(spots, o.w, o.h, cat, { f: o.f * (1 + 0.04 * (2 * rnd() - 1)) });
    if (!r.ok) continue;
    solved++;
    ok(F.between(r.Q[2], Q[2]) < 90 * SEC && F.between(r.Q[0], Q[0]) < 300 * SEC, `${what}: an answer is never a wrong one`);
    ok(Math.abs(r.lens.f / o.f - 1) < 0.004, `${what}: and the focal length`);
  }
  ok(solved >= least, `${what}: solved ${solved} of ${runs}, should be ${least} or more`);
}
for (let k = 0; k < 30; k++) ok(!solveAttitude(Array.from({ length: 12 + k * 4 }, () => ({ x: rnd() * 2400, y: rnd() * 1800, flux: 1 })), 2400, 1800, cat, { f: 1750 }).ok, "dots that aren't stars get no answer");
ok(solveAttitude([], 100, 100, cat).why === "few" && !solveAttitude(sky({ ...phone, limit: 1 }).spots.slice(0, 5), 2400, 1800, cat).ok, "too few to say");

/* the whole chain on a drawn photo: pixels, spots, attitude, and satellites where their streaks are */
{
  const open = Date.UTC(2026, 11, 27, 23, 30, 18), seconds = 5, stars = starTable(open), w = 900, h = 1200;
  const p = takePhoto({ w, h, f: 832, k1: -0.012, look: { az: 2 * RAD, el: 45 * RAD, lean: -4 * RAD }, site: KSC, open, seconds, stars, sats, glow: 12 });
  const found = findStars(toGrey(p.data, w, h), w, h), r = solveAttitude(found.spots, w, h, asSeen(stars, open), { f: 832 * 1.04 });
  ok(r.ok && r.matches.length > 150, `finds the stars: ${r.matches?.length}`);
  ok(F.between(r.Q[2], p.truth.Q[2]) < 8 * SEC && F.between(r.Q[0], p.truth.Q[0]) < 25 * SEC, "and the attitude, within a few arcseconds");
  ok(r.sigma.roll > r.sigma.across, "roll is the less certain direction");
  ok(r.guess.hits >= 18 && r.guess.of === 22, `two stars alone place ${r.guess.hits} of ${r.guess.of}`);
  const crossing = S.inPicture(sats, { Q: r.Q, lens: r.lens, w, h }, open, seconds, KSC);
  ok(crossing.map((s) => s.sat.id).sort().join() === p.truth.sats.map((s) => s.id).sort().join() && crossing.length === 2, "the same two satellites it drew");
  for (const c of crossing) {
    const a = c.path[0], b = c.path[c.path.length - 1], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], streak = found.spots.filter((s) => s.long > 4).find((s) => Math.hypot(s.x - mid[0], s.y - mid[1]) < 2);
    ok(streak, `${c.sat.name}: a streak within two pixels of where it should be`);
    ok(streak && Math.abs(Math.sin(streak.tilt - Math.atan2(b[1] - a[1], b[0] - a[0]))) < 0.08, `${c.sat.name}: leaning the right way`);
  }
  // how far off each streak is: next to nothing here, and a wrong clock shows up as a time
  const cam = { Q: r.Q, lens: r.lens }, size = { w, h }, left = r.others;
  const good = S.measure(crossing, left, cam, open, seconds, KSC);
  good.forEach((m, i) => ok(m && m.side < 12 * SEC && Math.abs(m.time) < 0.04, `${crossing[i].sat.name}: ${m && (m.side / SEC).toFixed(1)}″ to the side, ${m && m.time.toFixed(3)} s along`));
  good.forEach((m, i) => ok(m && F.between(m.j2000, F.apply(S.sightline(open + 2500, KSC).j2000, crossing[i].mid.teme)) < 40 * SEC, `${crossing[i].sat.name}: the streak's own direction among the stars`));
  for (const slow of [1700, -900]) {
    const late = open + slow, far = S.measure(S.inPicture(sats, { ...cam, ...size }, late, seconds, KSC), left, cam, late, seconds, KSC).filter(Boolean);
    ok(far.length === 2 && far.every((m) => Math.abs(m.time + slow / 1000) < 0.05 && m.side < 15 * SEC), `a clock ${slow / 1000} s out: ${far.map((m) => m.time.toFixed(2)).join(", ")}`);
  }
  const early = { ...crossing[0].sat, rec: { ...crossing[0].sat.rec, mo: crossing[0].sat.rec.mo - 0.05 * RAD } }, [moved] = S.measure(S.inPicture([early], { ...cam, ...size }, open, seconds, KSC), left, cam, open, seconds, KSC);
  ok(moved && moved.time > 0.6 && moved.time < 1.1, `an orbit 0.05° behind the real one: the streak is ${moved && moved.time.toFixed(2)} s ahead`);
  ok(S.measure(crossing, left.map((o) => ({ ...o, tilt: o.tilt + 0.7 })), cam, open, seconds, KSC).every((m) => m === null), "a streak with another slope isn't it");
  ok(S.measure(crossing, left.map((o) => ({ ...o, long: o.long * 3 })), cam, open, seconds, KSC).every((m) => m === null), "nor is one three times too long");
  ok(S.measure(crossing, left.map((o) => ({ ...o, edge: true })), cam, open, seconds, KSC).every((m) => m && m.time === null), "a streak that runs off the picture has no middle, so no time");
  // the numbers as a file: every row as long as the header, and the same angles as the page
  const file = toCsv({ name: 'a "dark", photo.jpg', w, h, open, seconds, place: { lat: 28.5728, lon: -80.649, h: 0.003 } }, r, crossing.map((c, i) => ({ ...c, off: good[i] }))), rows = file.trimEnd().split("\r\n"), head = rows[0].split(",");
  ok(rows.length === 3 && rows[1].startsWith('"a ""dark"", photo.jpg",900,1200,2026-12-27T23:30:20.500Z,5.000,28.57280,-80.64900'), `numbers to save: ${rows[1].slice(0, 90)}`);
  ok(rows.slice(1).every((row) => row.replace(/"(?:[^"]|"")*"/, "x").split(",").length === head.length), "a value for every column");
  const col = (row, name) => Number(rows[row].replace(/"(?:[^"]|"")*"/, "x").split(",")[head.indexOf(name)]);
  near(col(1, "dec_deg"), F.pointingOf(r.Q).dec / RAD, 1e-5, "declination in the file"); near(col(1, "along_s"), good[0].time, 1e-3, "time in the file"); near(col(2, "catalogue_number"), crossing[1].sat.id, 0, "and the catalogue number");
  ok(toCsv({ name: "x", w, h, open: null, seconds, place: null }, r, []).trimEnd().split("\r\n")[1].split(",").length === head.length, "a photo with no time, place or satellite still gives a row");
  // without the last change of frame the satellites land in the wrong place
  const skip = S.sightline(open + 2500, KSC), s = S.seen(by.get(10967), skip), px = F.project(r.lens, F.apply(r.Q, s.teme)), right = crossing.find((c) => c.sat.id === 10967).path[8];
  ok(Math.hypot(px[0] - right[0], px[1] - right[1]) > 2.5, "leaving out TEME to J2000 shows");
}

/* ---------- what the camera wrote down ---------- */
{
  const x = readExif(Uint8Array.from(atob(EXIF), (c) => c.charCodeAt(0)).buffer);
  ok(x.camera === "Example Phone 12" && x.exposure === 4 && x.focal35 === 24 && x.utc, "camera, exposure and lens");
  near(x.lat, 29.1889, 1e-5, "latitude"); near(x.lon, -81.0494, 1e-5, "longitude, west is negative"); near(x.compass, 244.6, 1e-9, "compass");
  ok(x.taken === Date.UTC(2026, 11, 29, 11, 31, 18, 250), "the time, with its offset and its fraction");
  near(focalPixels(x, 2268, 3024), 2096.6, 0.1, "focal length in pixels");
  ok(Object.keys(readExif(new Uint8Array(40).buffer)).length === 0 && Object.keys(readExif(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0, 9, 1, 2, 3, 4, 5, 6, 7, 8]).buffer)).length === 0, "nothing to read is not an error");
}

console.log(`sky: ${n - bad} passed, ${bad} failed`);
if (bad) process.exit(1);
