/**
 * film.js: turns a list of jobs into a whole film. makeFilm(spec).at(seconds) gives everything one frame needs: where
 * the spacecraft and camera are, which way it points, and which words and lines are showing. Nothing depends on the
 * frame before, so any moment can be drawn on its own.
 */
import { angleBetween, faceOf, JOBS, rateAt } from "./jobs.js";
import { LOWEST, makePlan } from "./plan.js";
import { makeClock } from "./clock.js";
import { chooseShots, makeCamera } from "./camera.js";
import { RE, TAU, clamp, ease, heightFrom, placeAt } from "./world.js";
import { cross, dot } from "../frames.js";

export const COLOURS = { charge: "#ffc44d", photo: "#ff8272", send: "#4fe08a", edge: "#62a8ff", star: "#c7a6ff" };
const RATE_LIMIT = 1.5; // degrees per second the example spacecraft can manage in all
export const DEFAULT = { title: "One lap, four jobs", date: "2027-06-21", jobs: [{ kind: "charge" }, { kind: "photo", place: "manicouagan" }, { kind: "send", place: "daytona" }, { kind: "edge" }] };

const mins = (s) => { const m = Math.floor(s / 60), r = Math.round(s - m * 60); return r === 60 ? `${m + 1} min` : m ? (r ? `${m} min ${r} s` : `${m} min`) : `${r} s`; };
const number = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"];

/** Above 0 and below 1 only at the edges: in over `a` seconds, out over `b`. */
const show = (s, from, to, a = 0.45, b = 0.35) => ease((s - from) / a) * (1 - ease((s - to + b) / b));

function chartFor(plan, job, turns, area) {
  const { orbit, attitude, jobs } = plan, start = jobs[0].a, end = jobs[jobs.length - 1].b;
  if (job.kind === "charge") {
    const from = start - 300, xs = [], ys = [], shade = [], N = 240; let dark = null;
    for (let k = 0; k <= N; k++) { const t = from + (orbit.period * k) / N, lit = orbit.lit(t), f = t >= start && t <= end ? Math.max(0, dot(attitude(t)[2], orbit.sun)) : 1; xs.push((t - from) / 60); ys.push(lit ? 100 * f : 0); if (!lit && dark == null) dark = (t - from) / 60; if ((lit || k === N) && dark != null) { shade.push([dark, (t - from) / 60]); dark = null; } }
    return { title: "Sunlight on the cells", unit: "%", xs, ys, top: 110, ticks: [0, 50, 100], xt: [0, 30, 60, 90], xu: "min", shade, shadeName: "in shadow", x: (t) => (t - from) / 60 };
  }
  if (job.kind === "photo") {
    const before = turns.find((m) => m.t1 <= job.a + 1 && m.t1 > job.a - 1), after = turns.find((m) => m.t0 >= job.b - 1 && m.t0 < job.b + 1), a = (before ? before.t0 : job.a) - 20, b = (after ? after.t1 : job.b) + 20, xs = [], ys = [];
    for (let k = 0; k <= 180; k++) { const t = a + ((b - a) * k) / 180; xs.push((t - a) / 60); ys.push(rateAt(attitude, t)); }
    const long = (b - a) / 60, step = long > 6 ? 2 : 1;
    return { title: "Turn rate", unit: "°/s", xs, ys, top: RATE_LIMIT * 1.22, ticks: [0, 0.5, 1], xt: Array.from({ length: Math.floor(long / step) + 1 }, (_, i) => i * step), xu: "min", limit: { y: RATE_LIMIT, name: "limit 1.5°/s" }, x: (t) => (t - a) / 60 };
  }
  if (job.kind === "send") {
    let a = job.centre, b = job.centre; while (heightFrom(orbit, job.place, a).el > 0) a -= 5; while (heightFrom(orbit, job.place, b).el > 0) b += 5;
    const xs = [], ys = []; for (let k = 0; k <= 160; k++) { const t = a + ((b - a) * k) / 160; xs.push((t - a) / 60); ys.push(heightFrom(orbit, job.place, t).el); }
    return { title: "Height in their sky", unit: "°", xs, ys, top: Math.max(40, Math.ceil((Math.max(...ys) + 6) / 10) * 10), ticks: [0, 30, 60, 90], xt: [0, 2, 4, 6, 8, 10], xu: "min", limit: { y: LOWEST, name: `too low under ${LOWEST}°` }, x: (t) => (t - a) / 60 };
  }
  if (job.kind === "edge") return { area, title: "Area facing the air" };
  return null;
}

function wordsFor(plan, job, area) {
  const { orbit } = plan;
  if (job.quiet) return { head: "Waiting", lines: ["Back to charging until the next one's in reach"] };
  if (job.kind === "charge") { let n = 0; for (let k = 0; k < 400; k++) n += orbit.lit((orbit.period * k) / 400) ? 1 : 0; return { lines: ["Solar cells square to the Sun"], mark: ["", `${Math.round((orbit.period * n) / 400 / 60)} of every ${Math.round(orbit.period / 60)} minutes`, " are in sunlight"] }; }
  if (job.kind === "photo") return { lines: [`Camera on ${job.place.name}`, `${Math.round(heightFrom(orbit, job.place, job.centre).range / 10) * 10} km away at the closest`], mark: ["It keeps turning, so the ground ", "stays still", ""] };
  if (job.kind === "send") { let a = job.centre, b = job.centre; while (heightFrom(orbit, job.place, a).el > LOWEST) a -= 2; while (heightFrom(orbit, job.place, b).el > LOWEST) b += 2; return { lines: [`Antenna on ${job.place.name}`, `Up to ${Math.round(heightFrom(orbit, job.place, job.centre).el)}° above their horizon`], mark: ["In reach for ", mins(b - a), ""] }; }
  if (job.kind === "edge") return { lines: ["Thin side to the air", "There's still a little of it at 500 km"], mark: ["", `${Math.round(area.flat / area.thin)} times less area`, " than face-on"] };
  return { lines: [`Camera on ${job.place.name}`], mark: ["Stars stay put, so it ", "holds perfectly still", ""] };
}

export function makeFilm(spec, { area = { thin: 0.024, flat: 0.338 } } = {}) {
  const day = Date.parse(`${spec.date}T00:00:00Z`), plan = Number.isFinite(day) && spec.jobs.length ? makePlan(spec.jobs, day) : null;
  if (!plan) return null;
  const { orbit, jobs, turns } = plan, shots = chooseShots(plan), clock = makeClock(plan, shots), camera = makeCamera(plan, clock, shots);
  const words = jobs.map((j) => ({ head: JOBS[j.kind].name, ...wordsFor(plan, j, area) })), charts = jobs.map((j) => (j.quiet ? null : chartFor(plan, j, turns, area)));
  const named = jobs.map((j, i) => i).filter((i) => !jobs[i].quiet), segOf = (kind, i) => clock.segs.find((g) => g.kind === kind && (kind === "turn" ? g.turn : g.job) === i);
  const intro = clock.segs[0], outro = clock.segs[clock.segs.length - 1], lap = `One lap of the Earth takes ${Math.round(orbit.period / 60)} minutes`;
  const start = jobs[0].a, list = named.map((i, k) => ({ n: k + 1, kind: jobs[i].kind, name: words[i].head, what: JOBS[jobs[i].kind].at ? jobs[i].place.name : JOBS[jobs[i].kind].says, when: k ? `+${Math.round((jobs[i].a - start) / 60)} min` : "start" }));
  const quickest = turns.map((m) => { let p = 0; for (let k = 0; k <= 60; k++) p = Math.max(p, rateAt(plan.attitude, m.t0 + ((m.t1 - m.t0) * k) / 60)); return p; });

  function at(sec) {
    const s = clamp(sec, 0, clock.length), g = clock.seg(s), t = clock.time(s), cam = camera.at(s), n = jobs.length;
    const i = g.kind === "intro" ? 0 : g.kind === "outro" ? n - 1 : g.kind === "turn" ? g.turn : g.job, x = s - g.s0, wide = cam.wide || 0, close = 1 - ease(wide * 6);
    const f = { s, t, date: orbit.date(t), speed: clock.speed(s), orbit, cam, Q: plan.attitude(t), lit: orbit.lit(t), sun: orbit.sun, close, wide, path: 0, chips: [], labels: [], show: {} };

    /* one job's words, lines and chart fade in one after another, and leave together */
    const wordsAt = (k) => {
      const h = segOf("hold", k), gone = h.lapse ? h.s0 + h.lapse.s0 + 0.5 : h.s1 - 0.1, a = (d, len = 0.45) => show(s, h.s0 + d, gone, len, 0.4), w = words[k]; if (s < h.s0 - 0.2 || s > gone) return null;
      return { kind: jobs[k].kind, head: w.head, headA: a(-0.15), lines: w.lines.map((text, m) => ({ text, a: a(0.55 + m * 0.85) })), mark: w.mark ? { parts: w.mark, a: a(0.55 + w.lines.length * 0.85 + 0.25) } : null, chart: charts[k] ? { ...charts[k], a: a(1.1, 0.6), now: charts[k].x ? charts[k].x(t) : 0, draw: ease((s - h.s0 - 1.2) / 1.6) } : null, scrim: a(-0.3, 0.7) };
    };
    for (let k = Math.max(0, i - 1); k <= Math.min(n - 1, i + 1); k++) { const w = wordsAt(k); if (w) f.words = w; }

    if (g.kind === "turn" && !(jobs[g.turn].quiet && false)) { const m = turns[g.turn]; f.turn = { angle: m.angle, seconds: m.t1 - m.t0, peak: quickest[g.turn], to: jobs[g.turn + 1].kind, a: show(x, 0.35, g.S - 0.15, 0.5, 0.45), text: `Turn ${Math.round(m.angle)}°`, sub: `${mins(m.t1 - m.t0)}, never faster than ${quickest[g.turn].toFixed(1)}°/s`, done: ease(x / g.S) }; }

    /* the job names along the top: the next one fills up while the spacecraft turns towards it */
    const chipsA = g.kind === "intro" ? show(x, 7.2, 99, 0.7) : g.kind === "outro" ? 1 - ease((x - 0.2) / 0.8) : 1;
    f.chips = named.map((k, m) => ({ n: m + 1, name: words[k].head, kind: jobs[k].kind, a: chipsA, fill: g.kind === "hold" || g.kind === "intro" || g.kind === "outro" ? (k === i ? 1 : 0) : k === g.turn + 1 ? ease(x / g.S) : k === g.turn ? 1 - ease(x / g.S) : 0 }));

    /* opening and closing: the title, then the jobs one by one */
    if (g.kind === "intro") f.title = { text: spec.title, a: show(x, 0.3, 6.7, 0.7, 0.6), sub: lap, subA: show(x, 1.1, 6.7, 0.6, 0.6), list: list.map((l, k) => ({ ...l, when: null, a: show(x, 2 + k * (3 / Math.max(3, list.length)), 6.7, 0.5, 0.6) })) };
    if (g.kind === "outro") f.title = { text: spec.title, a: show(x, 4.6, 99, 0.8), sub: `${number[named.length] ? number[named.length][0].toUpperCase() + number[named.length].slice(1) : named.length} ${named.length === 1 ? "job" : "jobs"} in ${Math.round((jobs[n - 1].b - start) / 60)} minutes`, subA: show(x, 5.1, 99, 0.7), list: list.map((l, k) => ({ ...l, a: show(x, 5.6 + k * 0.28, 99, 0.6) })) };

    /* lines and marks, each tied to the job that needs it, fading across the turn */
    const part = (kind) => { let a = 0; jobs.forEach((j, k) => { if (j.kind !== kind) return; const h = segOf("hold", k); a = Math.max(a, show(s, h.s0 - 1, h.s1 + 0.9, 1, 0.9)); }); return a * close; };
    f.show = { axes: close * (0.35 + 0.65 * (g.kind === "turn" ? 1 : 0.8)), sun: part("charge") * (f.lit ? 1 : 0), beam: part("photo"), link: part("send"), velocity: part("edge"), star: part("star") };
    const nearest = (kind) => { let b = -1; jobs.forEach((j, k) => { if (j.kind === kind && (b < 0 || Math.abs(k - i) < Math.abs(b - i))) b = k; }); return b; };
    f.target = f.show.beam > 0 ? jobs[nearest("photo")].place : null; f.station = f.show.link > 0 ? jobs[nearest("send")].place : null; f.star = f.show.star > 0 ? jobs[nearest("star")] : null;
    f.path = g.kind === "intro" ? show(x, 0.6, 99, 1.2) * (0.25 + 0.75 * wide) : 0.25 + 0.75 * wide;
    f.pathNames = wide;
    return f;
  }

  /* the lap, coloured by whatever the spacecraft is doing there */
  const kindAt = (t) => { for (let k = 0; k < jobs.length; k++) { const j = jobs[k], a = k ? (turns[k - 1].t0 + turns[k - 1].t1) / 2 : j.a, b = k < jobs.length - 1 ? (turns[k].t0 + turns[k].t1) / 2 : j.b; if (t >= a && t <= b) return j.quiet ? null : j.kind; } return null; };
  /* the ground the camera sees up close, for the sharp pictures */
  const cells = [];
  for (let s = intro.s1 - 1.5; s < outro.s0 + 1.5; s += 0.5) { const f = camera.at(s), t = clock.time(s), spin = orbit.spin(t); if ((f.wide || 0) > 0.6) continue; for (const [dx, dy] of [[0, 0], [0, -0.6], [-0.7, -0.6], [0.7, -0.6], [0, -0.95], [0.7, -0.95], [-0.7, -0.95], [0.6, -0.2], [-0.6, -0.2]]) { const v = [f.right[0] * dx * f.tan * f.aspect + f.top[0] * dy * f.tan - f.back[0], f.right[1] * dx * f.tan * f.aspect + f.top[1] * dy * f.tan - f.back[1], f.right[2] * dx * f.tan * f.aspect + f.top[2] * dy * f.tan - f.back[2]], q = Math.hypot(...v), u = v.map((c) => c / q), b = dot(f.pos, u), c = dot(f.pos, f.pos) - RE * RE, d = b * b - c; if (d < 0 || b > 0) continue; const p = f.pos.map((c2, k) => c2 + u[k] * (-b - Math.sqrt(d))); cells.push([(Math.asin(clamp(p[2] / RE, -1, 1)) * 360) / TAU, (((Math.atan2(p[1], p[0]) - spin) * 360) / TAU + 1080 + 180) % 360 - 180]); } }
  return { spec, plan, clock, length: clock.length, at, kindAt, ground: cells, list, intro, outro, period: orbit.period };
}
export { angleBetween, faceOf, placeAt, cross };
