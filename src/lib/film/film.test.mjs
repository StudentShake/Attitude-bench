/* The film standard, as tests. Every rule here began as a note on a real film: it moved too fast, it turned too
   suddenly, the frame flipped, there were too many words. Each one runs on every pair of places, and on odd orders. */
import { DEFAULT, makeFilm } from "./film.js";
import { JOBS, angleBetween, faceOf, rateAt } from "./jobs.js";
import { onScreen, swing } from "./camera.js";
import { RE, LOOK_AT, STATIONS, TARGETS, add, heightFrom, len, placeAt } from "./world.js";
import { QToSAR } from "../course.js";
import { mul, orthogonalityError, transpose } from "../attitude.js";
import { dot } from "../frames.js";

let n = 0, bad = 0; const worst = {};
const ok = (yes, what) => { n++; if (!yes) { bad++; if (bad < (process.env.ALL ? 1e9 : 25)) console.error("FAIL", what); } };
const most = (k, v, what) => { if (!(k in worst) || v > worst[k].v) worst[k] = { v, what }; };

/* how the spacecraft is turned, as the viewer sees it */
const seen = (f) => { const C = [f.cam.right, f.cam.top, f.cam.back]; return mul(f.Q, transpose(C)); };

function check(spec, name) {
  const film = makeFilm(spec); ok(film, `${name}: a lap can be found`); if (!film) return;
  const { plan, clock } = film, { orbit, jobs, turns } = plan, FPS = 30, N = Math.floor(film.length * FPS); let p = null, w0 = null, shown = 0;
  /* 1. the jobs are really done */
  for (const j of jobs) {
    const at = Math.abs(dot([0, 1, 2].map((k) => faceOf(j)[0] * j.at(j.a)[0][k] + faceOf(j)[1] * j.at(j.a)[1][k] + faceOf(j)[2] * j.at(j.a)[2][k]), j.kind === "charge" ? orbit.sun : j.kind === "edge" ? orbit.ahead(j.a) : j.kind === "star" ? j.dir : (() => { const v = add(placeAt(orbit, j.place, j.a), orbit.pos(j.a), -1), r = len(v); return v.map((c) => c / r); })()) - 1);
    ok(at < 1e-9, `${name}: ${j.kind} points where it says`); ok(orthogonalityError(j.at(j.b)) < 1e-12, `${name}: ${j.kind} is a proper rotation`);
    if (j.kind === "send") ok(heightFrom(orbit, j.place, j.centre).el > 15, `${name}: the station can hear it`);
    if (j.kind === "photo") ok(dot(placeAt(orbit, j.place, j.centre), orbit.sun) > 0, `${name}: the photo is taken in daylight`);
  }
  /* 2. every turn goes the short way, joins up at both ends, and stays inside the limit */
  turns.forEach((m, i) => {
    const mid = (m.t0 + m.t1) / 2; ok(Math.abs(m.angle - angleBetween(jobs[i].at(mid), jobs[i + 1].at(mid))) < 1e-6 && m.angle <= 180, `${name}: turn ${i + 1} is the short way`);
    for (const t of [m.t0, m.t1]) { const jump = angleBetween(plan.attitude(t - 1e-4), plan.attitude(t + 1e-4)); most("jump in attitude at a join, deg", jump, name); ok(jump < 1e-3, `${name}: no jump in attitude`); const e = 0.05, a = rateAt(plan.attitude, t - e, e), b = rateAt(plan.attitude, t + e, e); most("jump in rate at a join, deg/s", Math.abs(a - b), name); ok(Math.abs(a - b) < 0.01, `${name}: no jump in rate, ${a} to ${b}`); }
    let top = 0; for (let k = 0; k <= 80; k++) top = Math.max(top, rateAt(plan.attitude, m.t0 + ((m.t1 - m.t0) * k) / 80)); most("fastest real turn, deg/s", top, name); ok(top < 1.52, `${name}: turn ${i + 1} peaks at ${top.toFixed(2)} deg/s`);
    const g = clock.segs.find((q) => q.kind === "turn" && q.turn === i); ok(g.S >= 3.6 - 1e-9, `${name}: turn ${i + 1} is on screen for ${g.S.toFixed(1)} s`); most("shortest turn on screen, s (negative)", -g.S, name);
  });
  /* 3. frame by frame, the way it's watched */
  for (let k = 0; k <= N; k++) {
    const s = k / FPS, f = film.at(s), g = clock.seg(s), Q = seen(f), up = orbit.up(f.t), r = len(f.cam.pos) - RE, away = g.lapse && s > g.s0 + g.lapse.s0 && s < g.s0 + g.lapse.s0 + g.lapse.L, close = (g.kind === "hold" || g.kind === "turn") && !away;
    ok(r > 290, `${name}: camera ${r.toFixed(0)} km up at ${s.toFixed(1)} s`); most("lowest camera, km (negative)", -r, name);
    if (close) { const tilt = Math.abs(dot(f.cam.right, up)); ok(tilt < 1e-6, `${name}: level at ${s.toFixed(1)} s`); }
    ok(Math.abs(f.cam.at[0]) < 0.9 && Math.abs(f.cam.at[1]) < 0.95, `${name}: spacecraft in the frame at ${s.toFixed(1)} s, ${f.cam.at.map((v) => v.toFixed(2))}`);
    if (p) {
      ok(f.t > p.t, `${name}: time runs forward at ${s.toFixed(2)} s`);
      const cam = swing(p.cam, f.cam) * FPS, { u, theta } = QToSAR(mul(Q, transpose(p.S))), w = u ? u.map((c) => c * theta * FPS) : [0, 0, 0], W = Math.hypot(...w); most("fastest camera swing, deg per second of film", cam, `${name} at ${s.toFixed(1)} s`); ok(cam < 40, `${name}: camera swings ${cam.toFixed(0)} deg/s at ${s.toFixed(1)} s`);
      if (close) { most("fastest turn on screen, deg per second of film", W, `${name} at ${s.toFixed(1)} s`); ok(W < 75, `${name}: turns ${W.toFixed(0)} deg/s on screen at ${s.toFixed(1)} s`); if (w0) { const jerk = Math.hypot(w[0] - w0[0], w[1] - w0[1], w[2] - w0[2]); most("biggest change in that between frames, deg/s", jerk, `${name} at ${s.toFixed(1)} s`); ok(jerk < 7, `${name}: a jolt of ${jerk.toFixed(1)} deg/s at ${s.toFixed(1)} s`); } w0 = w; } else w0 = null;
    }
    if (g.kind === "hold" && (jobs[g.job].kind === "photo" || jobs[g.job].kind === "send" || jobs[g.job].kind === "star") && close && s > g.s0 + 0.6 && s < g.s1 - 0.6) { const j = jobs[g.job], q = onScreen(f.cam, j.kind === "star" ? j.dir : add(placeAt(orbit, j.place, f.t), f.cam.pos, -1)); ok(q && Math.abs(q[0]) < 1 && Math.abs(q[1]) < 1, `${name}: ${j.place.name} in the frame at ${s.toFixed(1)} s, ${q?.map((v) => v.toFixed(2))}`); }
    /* 4. one thing at a time */
    const lines = f.words ? [f.words.headA, ...f.words.lines.map((l) => l.a), f.words.mark?.a || 0] : [], coming = lines.filter((a, i) => a > 0.02 && a < 0.5 && s < g.s0 + 4 && i).length; ok(coming <= 1, `${name}: ${coming} lines arrive together at ${s.toFixed(1)} s`);
    ok(!(f.words?.headA > 0.35 && f.turn?.a > 0.35), `${name}: words overlap at ${s.toFixed(1)} s`); if (f.title && f.title.a > 0.5) shown++;
    p = { t: f.t, cam: f.cam, S: Q };
  }
  ok(shown > 3 * FPS, `${name}: the title stays long enough to read`);
  /* 5. words get read: a third of a second each, from the moment the last line is in */
  jobs.forEach((j, i) => { const g = clock.segs.find((q) => q.kind === "hold" && q.job === i), f = film.at(g.s0 + (g.lapse ? g.lapse.s0 : g.S) * 0.8), w = f.words; if (!w) return ok(false, `${name}: ${j.kind} has words`); const count = [w.head, ...w.lines, ...(w.mark ? w.mark.parts : [])].map((l) => l.text ?? l).join(" ").split(/\s+/).filter(Boolean).length, S = g.lapse ? g.lapse.s0 : g.S; most("words per second", count / S, name); ok(count / S < 4.8, `${name}: ${count} words in ${S.toFixed(1)} s`); ok(w.lines.length <= 2, `${name}: at most two lines and a highlight`); });
  return film;
}

check(DEFAULT, "the example");
for (const a of TARGETS) for (const b of STATIONS) check({ ...DEFAULT, jobs: [{ kind: "charge" }, { kind: "photo", place: a.id }, { kind: "send", place: b.id }, { kind: "edge" }] }, `${a.id} to ${b.id}`);
check({ ...DEFAULT, jobs: [{ kind: "edge" }] }, "one job"); check({ ...DEFAULT, jobs: [{ kind: "send", place: "canberra" }, { kind: "charge" }] }, "station first");
for (const s of LOOK_AT) check({ ...DEFAULT, date: "2027-01-04", jobs: [{ kind: "charge" }, { kind: "star", place: s.id }, { kind: "edge" }] }, `star ${s.id}`);
check({ ...DEFAULT, date: "2027-12-21", jobs: [{ kind: "photo", place: "nile" }, { kind: "edge" }, { kind: "send", place: "svalbard" }, { kind: "star", place: "vega" }, { kind: "charge" }] }, "five in a mixed order");
check({ ...DEFAULT, jobs: [{ kind: "photo", place: "reef" }, { kind: "photo", place: "himalaya" }] }, "two photos");

ok(makeFilm({ ...DEFAULT, jobs: [] }) === null && makeFilm({ ...DEFAULT, date: "soon" }) === null, "nothing to film gives nothing");
{ const a = makeFilm(DEFAULT), b = makeFilm(DEFAULT); ok(JSON.stringify(a.at(23.4).Q) === JSON.stringify(b.at(23.4).Q) && JSON.stringify(a.at(23.4).cam) === (a.at(50), JSON.stringify(a.at(23.4).cam)), "the same moment is always the same frame"); }
for (const [k, j] of Object.entries(JOBS)) ok(!/[\u2014\u2013;]/.test(j.name + j.says), `${k}: plain words`);

if (process.env.SHOW) for (const [k, v] of Object.entries(worst)) console.log(`${k}: ${Math.abs(v.v).toPrecision(3)} (${v.what})`);
console.log(`film: ${n - bad} passed, ${bad} failed`);
if (bad) process.exit(1);
