/* Scene engine checks. Run with: npm run test:scenes */
import { mul, transpose, quatToDCM, orthogonalityError, eulerToDCM, RAD, DEG } from "./attitude.js";
import { EAToQ, QToEA, QToSAR, SARToQ, quatToQ, toCourseQuat, fromCourseQuat } from "./course.js";
import { slerp, wrap180 } from "./director.js";
import * as S from "./scenes.js";
import { readNumber } from "./readNumber.js";
import { ownProblem, FAMILIES } from "./ownProblem.js";
import { grade, diagnose } from "./practice.js";

let pass = 0, fail = 0;
const check = (name, ok, info = "") => { if (ok) pass++; else { fail++; if (fail < 25) console.log("  FAIL:", name, info); } };
const maxDiff = (A, B) => Math.max(...A.flatMap((row, r) => row.map((v, c) => Math.abs(v - B[r][c]))));

let seed = 20261223;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const randQuat = () => {
  for (;;) {
    const q = [0, 0, 0, 0].map(() => rnd() * 2 - 1);
    const n = Math.hypot(...q);
    if (n > 0.1 && n < 1) return q.map((v) => v / n);
  }
};
const randPlan = (n) => ({
  name: "test", start: randQuat(),
  scenes: Array.from({ length: n }, () => S.makeScene(randQuat(), {
    seconds: 1 + Math.round(rnd() * 58) / 2, path: S.PATHS[rnd() < 0.5 ? 0 : 1], timing: S.TIMINGS[rnd() < 0.5 ? 0 : 1],
  })),
});

console.log("--- 1,000 random frames against a second route through the library ---");
for (let n = 0; n < 1000; n++) {
  const ready = S.prepare(randPlan(1 + Math.floor(rnd() * 8)));
  const t = rnd() * ready.total;
  const st = S.stateAt(ready, t);
  const sc = ready.scenes[st.index];
  const x = (t - sc.t0) / sc.seconds;
  let expected;
  if (sc.path === "single") {
    // second route: quaternion interpolation instead of the axis-angle matrix
    const p = S.TIMING[sc.timing].s(x);
    expected = quatToDCM(slerp(sc.from, sc.to, p));
  } else {
    // second route: partial 3-2-1 angles through the closed-form Euler matrix
    const ea = QToEA(mul(quatToDCM(sc.to), transpose(quatToDCM(sc.from))), [3, 2, 1]);
    const ang = [wrap180(ea.alpha), ea.beta, wrap180(ea.gamma)];
    const tot = ang.reduce((m, a) => m + Math.abs(a), 0);
    let a0 = 0;
    const part = ang.map((a) => {
      const w = Math.abs(a) / tot, y = Math.max(0, Math.min(1, (x - a0) / w));
      a0 += w;
      return a * S.TIMING[sc.timing].s(y);
    });
    expected = mul(eulerToDCM(part.map((d) => d * RAD), [3, 2, 1]), quatToDCM(sc.from));
  }
  check("frame matches", maxDiff(st.Q, expected) < 1e-9, `${sc.path}/${sc.timing} ${maxDiff(st.Q, expected).toExponential(1)}`);
  check("frame is a rotation", orthogonalityError(st.Q) < 1e-12);
  // every card of that frame describes the same attitude
  const ea = QToEA(st.Q, [3, 2, 1]), sar = QToSAR(st.Q), q = toCourseQuat(st.quat);
  check("Euler card", maxDiff(EAToQ(ea.alpha, ea.beta, ea.gamma, [3, 2, 1]), st.Q) < 1e-9);
  check("SAR card", !sar.u || maxDiff(SARToQ(sar.u, sar.theta), st.Q) < 1e-7);
  check("quaternion card", maxDiff(quatToQ(fromCourseQuat(q)), st.Q) < 1e-9);
}

console.log("--- scenes join without a jump, and end where they say ---");
for (let n = 0; n < 200; n++) {
  const ready = S.prepare(randPlan(4));
  check("starts at the start", maxDiff(S.stateAt(ready, 0).Q, quatToDCM(ready.start)) < 1e-12);
  ready.scenes.forEach((sc) => {
    const a = S.stateAt(ready, sc.t1 - 1e-7), b = S.stateAt(ready, sc.t1 + (sc.index < 3 ? 1e-7 : 0));
    check("no jump", maxDiff(a.Q, b.Q) < 1e-5);
    check("lands on target", maxDiff(S.stateAt(ready, sc.t1).Q, quatToDCM(sc.to)) < 1e-9);
  });
}

console.log("--- body rate against a finite difference of [Q] ---");
for (let n = 0; n < 600; n++) {
  const ready = S.prepare(randPlan(2));
  const sc = ready.scenes[Math.floor(rnd() * 2)];
  const leg = sc.legs[Math.floor(rnd() * sc.legs.length)];
  const t = sc.t0 + sc.seconds * (leg.x0 + (leg.x1 - leg.x0) * (0.1 + 0.8 * rnd()));
  const h = 1e-4;
  const Qp = S.stateAt(ready, t + h).Q, Qm = S.stateAt(ready, t - h).Q, st = S.stateAt(ready, t);
  // dQ/dt Qᵀ = −[ω×]
  const W = mul(Qp.map((r, i) => r.map((v, j) => (v - Qm[i][j]) / (2 * h))), transpose(st.Q));
  const w = [W[1][2], W[2][0], W[0][1]].map((v) => v * DEG);
  check("rate", Math.max(...w.map((v, i) => Math.abs(v - st.omega[i]))) < 1e-3 * (1 + st.rate), `${w} vs ${st.omega}`);
}

console.log("--- rest to rest, peak rate and rate limits ---");
for (let n = 0; n < 200; n++) {
  const plan = randPlan(1);
  plan.scenes[0].timing = "smooth"; plan.scenes[0].path = "single";
  const ready = S.prepare(plan), sc = ready.scenes[0];
  check("starts at rest", S.stateAt(ready, 0).rate < 1e-9);
  check("ends at rest", S.stateAt(ready, ready.total - 1e-9).rate < 1e-6);
  let top = 0;
  for (let i = 0; i <= 400; i++) top = Math.max(top, S.stateAt(ready, (ready.total * i) / 400).rate);
  check("peak is 1.875 × average", Math.abs(top - sc.peak) < 1e-3 * sc.peak && Math.abs(sc.peak - (1.875 * sc.angle) / sc.seconds) < 1e-9);
  const limited = S.prepare({ ...plan, scenes: [{ ...plan.scenes[0], seconds: S.shortestSeconds(sc, 3) }] });
  check("shortest time meets the limit", Math.abs(limited.scenes[0].peak - 3) < 1e-9);
}

console.log("--- files and links ---");
for (let n = 0; n < 50; n++) {
  const plan = { ...randPlan(1 + Math.floor(rnd() * 8)), name: "Pass 4: û → θ", maxRate: 3 };
  const back = S.fromFile(JSON.parse(JSON.stringify(S.toFile(plan))));
  const link = S.fromLink(S.toLink(plan));
  check("file keeps the attitudes", back.scenes.every((s, i) => maxDiff(quatToDCM(s.to), quatToDCM(plan.scenes[i].to)) < 1e-6));
  check("file keeps the settings", back.name === plan.name && back.maxRate === 3 && back.scenes.every((s, i) => s.seconds === plan.scenes[i].seconds && s.path === plan.scenes[i].path && s.timing === plan.scenes[i].timing));
  check("link keeps the attitudes", link && link.scenes.every((s, i) => maxDiff(quatToDCM(s.to), quatToDCM(plan.scenes[i].to)) < 1e-4));
}
for (const bad of [null, {}, { format: "x" }, { format: "attitude-bench.scenes", version: 2 }, { format: "attitude-bench.scenes", version: 1, start: { q: [0, 0, 0, 0] }, scenes: [] },
  { format: "attitude-bench.scenes", version: 1, start: { q: [0, 0, 0, 1] }, scenes: [{ to: { q: [1, 2, "3", 4] } }] },
  { format: "attitude-bench.scenes", version: 1, start: { q: [0, 0, 0, 1] }, scenes: Array(9).fill({ to: { q: [0, 0, 0, 1] } }) }]) {
  let msg = null;
  try { S.fromFile(bad); } catch (e) { msg = e.message; }
  check("bad file is refused with a message", typeof msg === "string" && msg.length > 10, JSON.stringify(bad));
}
check("bad link is null", S.fromLink("not-a-link") === null);

console.log("--- editing ---");
{
  const p = randPlan(3), [a, b, c] = p.scenes;
  check("move", S.moveScene(p, a.id, 1).scenes.map((s) => s.id).join() === [b.id, a.id, c.id].join());
  check("move past the end stops", S.moveScene(p, c.id, 5) === p);
  check("remove", S.removeScene(p, b.id).scenes.length === 2 && p.scenes.length === 3);
  check("empty plan", S.stateAt(S.prepare({ name: "", start: [1, 0, 0, 0], scenes: [] }), 3).index === -1);
  const same = S.prepare({ name: "", start: a.to, scenes: [S.makeScene(a.to)] });
  check("a hold has no rate", same.scenes[0].legs.length === 0 && S.stateAt(same, 2).rate === 0);
}

console.log("--- number boxes ---");
const num = (t, v) => { const r = readNumber(t); check(`reads ${t}`, r.ok && Math.abs(r.value - v) < 1e-12, JSON.stringify(r)); };
num("1/2", 0.5); num("-7/10", -0.7); num("sqrt(2)/2", Math.SQRT1_2); num("√2/2", Math.SQRT1_2); num("√(3)/2", Math.sqrt(3) / 2);
num("0,5", 0.5); num(".5", 0.5); num("−0.342", -0.342); num("1e-3", 1e-3); num("30°", 30); num("2sqrt(3)", 2 * Math.sqrt(3)); num("cos(60)", 0.5);
num("sin(30)^2", 0.25); num("180/pi", 180 / Math.PI); num("-(1+2)*3", -9); num("2^-1", 0.5); num("-2^2", -4); num("  12.50 ", 12.5); num("pi/2", Math.PI / 2);
for (const t of ["", "abc", "1/0", "1..2", "3 4", "sqrt(-1)", "(1", "1+", "alert(1)", "1,000,5", "--"]) check(`refuses "${t}"`, !readNumber(t).ok && readNumber(t).message.length > 5, JSON.stringify(readNumber(t)));

console.log("--- checking your own numbers ---");
for (let n = 0; n < 300; n++) {
  const [from, to] = [FAMILIES[Math.floor(rnd() * 4)], FAMILIES[Math.floor(rnd() * 4)]];
  if (from === to) continue;
  const quat = randQuat(), Q = quatToQ(quat), ea = QToEA(Q, [3, 2, 1]), sar = QToSAR(Q);
  const given = { euler: { ea: [ea.alpha, ea.beta, ea.gamma] }, dcm: { Q }, sar: { u: sar.u, theta: sar.theta }, quat: { q: toCourseQuat(quat) } }[from];
  const r = ownProblem(from, to, given);
  check("builds", r.ok, `${from}-${to} ${r.message}`);
  if (!r.ok) continue;
  check("the right answer passes", r.problem.ask.every((f) => grade(f, String(f.value)).ok), `${from}-${to}`);
}
{
  const q = ownProblem("sar", "quat", { u: [0, 0, 1], theta: 90 }).problem;
  const first = Object.fromEntries(q.ask.map((f, i) => [f.id, String([Math.SQRT1_2, 0, 0, Math.SQRT1_2][i])]));
  check("names scalar first", /scalar first/i.test(diagnose(q, first) || ""), diagnose(q, first));
  const d = ownProblem("euler", "dcm", { ea: [30, 20, 10] }).problem;
  const T = transpose(EAToQ(30, 20, 10, [3, 2, 1]));
  check("names a transpose", /swapped/i.test(diagnose(d, Object.fromEntries(d.ask.map((f) => [f.id, String(T[+f.id[1] - 1][+f.id[2] - 1])]))) || ""));
  check("refuses a matrix that isn't a rotation", !ownProblem("dcm", "quat", { Q: [[1, 0, 0], [0, 1, 0], [0, 0, 2]] }).ok);
  check("refuses a mirror", !ownProblem("dcm", "quat", { Q: [[1, 0, 0], [0, 1, 0], [0, 0, -1]] }).ok);
  check("refuses a zero axis", !ownProblem("sar", "quat", { u: [0, 0, 0], theta: 20 }).ok);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
