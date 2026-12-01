// Tests for the course-notation adapter: the closed-form matrices written out
// longhand in course.js, checked against the library over random attitudes,
// plus edge cases, animations and Test Prep.
import * as A from './attitude.js';
import * as C from './course.js';
import * as D from './director.js';
import * as P from './practice.js';

let pass = 0, fail = 0;
const check = (name, cond, info = '') => {
  if (cond) pass++; else { fail++; console.log('  FAIL:', name, info); }
};
const maxDiff = (X, Y) => {
  let m = 0;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) m = Math.max(m, Math.abs(X[r][c] - Y[r][c]));
  return m;
};
const vdiff = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));

let seed = 4242;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const randQuat = () => {
  for (;;) {
    const v = [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1];
    const n = Math.hypot(...v);
    if (n > 1e-3 && n <= 1) return A.canonicalQuat(v.map((x) => x / n));
  }
};

console.log('--- quaternion -> SAR keeps axis signs ---');
{
  const q = C.SARToQuat([0, -1, 0], 90);
  check('q for -y, 90°', vdiff(q, [0, -Math.SQRT1_2, 0, Math.SQRT1_2]) < 1e-12, JSON.stringify(q));
  const r = C.quatToSAR(q);
  check('axis comes back as -y', vdiff(r.u, [0, -1, 0]) < 1e-12 && Math.abs(r.theta - 90) < 1e-10, JSON.stringify(r));
  const r2 = C.quatToSAR(q.map((v) => -v));
  check('-q gives the same SAR', vdiff(r2.u, [0, -1, 0]) < 1e-12 && Math.abs(r2.theta - 90) < 1e-10);
}

console.log('--- SAR -> DCM formula agrees with the library (2000 random) ---');
for (let k = 0; k < 2000; k++) {
  const qLib = randQuat();
  const { axis, angle } = A.quatToAxisAngle(qLib);
  check('SAR matrix', maxDiff(C.SARToQ(axis, angle * A.DEG), A.quatToDCM(qLib)) < 1e-12);
}

console.log('--- DCM -> SAR agrees with the library (2000 random) ---');
for (let k = 0; k < 2000; k++) {
  const qLib = randQuat();
  const { axis, angle } = A.quatToAxisAngle(qLib);
  const r = C.QToSAR(A.quatToDCM(qLib));
  check('SAR from Q', Math.abs(r.theta - angle * A.DEG) < 1e-7 && vdiff(r.u, axis) < 1e-6,
    JSON.stringify([r, axis, angle * A.DEG]));
}

console.log('--- SAR <-> course quaternion round trip (2000 random) ---');
for (let k = 0; k < 2000; k++) {
  const qc = C.toCourseQuat(randQuat());
  const r = C.quatToSAR(qc);
  check('quat/SAR', vdiff(C.SARToQuat(r.u, r.theta), qc) < 1e-12);
}

console.log('--- course quaternion ordering round trip and q4 ≥ 0 (2000 random) ---');
for (let k = 0; k < 2000; k++) {
  const qLib = randQuat();
  const qc = C.toCourseQuat(qLib);
  check('order', vdiff(C.fromCourseQuat(qc), qLib) < 1e-15 && qc[3] >= 0);
}

console.log('--- 3-2-1 closed form agrees with EAToQ (1000 random) ---');
for (let k = 0; k < 1000; k++) {
  const a = rnd() * 360, b = rnd() * 178 - 89, g = rnd() * 360;
  check('Q321', maxDiff(C.closedFormQ321(a, b, g), C.EAToQ(a, b, g, [3, 2, 1])) < 1e-12);
}

console.log('--- QToEA ranges and round trip, all 12 sequences (300 each) ---');
for (const seq of A.SEQUENCES) {
  let ok = true, info = '';
  for (let k = 0; k < 300; k++) {
    const Q = A.quatToDCM(randQuat());
    const ea = C.QToEA(Q, seq);
    const inRange = ea.alpha >= 0 && ea.alpha < 360 && ea.gamma >= 0 && ea.gamma < 360 &&
      (A.isProper(seq) ? ea.beta >= 0 && ea.beta <= 180 : ea.beta >= -90 && ea.beta <= 90);
    const err = maxDiff(C.EAToQ(ea.alpha, ea.beta, ea.gamma, seq), Q);
    if (!inRange || err > 1e-9) { ok = false; info = JSON.stringify({ ea, err }); }
  }
  check(`EA ${seq.join('-')}`, ok, info);
}

console.log('--- the 3D model shows row i of [Q] as body axis i (2000 random) ---');
for (let k = 0; k < 2000; k++) {
  const qLib = randQuat();
  const Q = A.quatToDCM(qLib);
  const m = C.meshQuat(qLib);
  const ok = [0, 1, 2].every((i) => {
    const e = [0, 0, 0]; e[i] = 1;
    return vdiff(C.rotateByXYZW(m, e), Q[i]) < 1e-12;
  });
  check('model axes = rows of Q', ok);
}
{
  // yaw 90° (3-2-1, α = 90): the body x axis has to be drawn along inertial +Y
  const m = C.meshQuat(A.dcmToQuat(C.EAToQ(90, 0, 0, [3, 2, 1])));
  check('yaw 90: drawn x_B along +Y', vdiff(C.rotateByXYZW(m, [1, 0, 0]), [0, 1, 0]) < 1e-12);
}

console.log('--- animations land exactly on the attitude they describe ---');
for (const seq of A.SEQUENCES) {
  for (let k = 0; k < 40; k++) {
    const ang = [rnd() * 360, A.isProper(seq) ? 5 + rnd() * 170 : rnd() * 170 - 85, rnd() * 360];
    const end = D.eulerFrame(seq, ang, 3);
    check(`euler play ${seq.join('-')} ends on target`, maxDiff(A.quatToDCM(end.quat), C.EAToQ(ang[0], ang[1], ang[2], seq)) < 1e-9);
    const one = D.eulerFrame(seq, ang, 1);
    check(`euler play ${seq.join('-')} after step 1`, maxDiff(A.quatToDCM(one.quat), C.EAToQ(ang[0], 0, 0, seq)) < 1e-9);
    const two = D.eulerFrame(seq, ang, 2);
    check(`euler play ${seq.join('-')} after step 2`, maxDiff(A.quatToDCM(two.quat), C.EAToQ(ang[0], ang[1], 0, seq)) < 1e-9);
  }
}
for (let k = 0; k < 200; k++) {
  const qLib = randQuat();
  const { axis, angle } = A.quatToAxisAngle(qLib);
  const end = D.sarFrame(axis, angle * A.DEG, 1);
  check('single turn ends on target', maxDiff(A.quatToDCM(end.quat), A.quatToDCM(qLib)) < 1e-9);
  const q2 = randQuat();
  check('slerp endpoints', maxDiff(A.quatToDCM(D.slerp(qLib, q2, 0)), A.quatToDCM(qLib)) < 1e-9 &&
    maxDiff(A.quatToDCM(D.slerp(qLib, q2, 1)), A.quatToDCM(q2)) < 1e-9);
}

console.log('--- Test Prep: answer keys grade as correct, common slips get named ---');
for (const t of P.TYPES) {
  for (let k = 0; k < 150; k++) {
    const p = P.makeProblem(t.key, rnd);
    const ans = Object.fromEntries(p.ask.map((f) => [f.id, f.value.toFixed(4)]));
    check(`${t.key} key passes`, p.ask.every((f) => P.grade(f, ans[f.id]).ok), JSON.stringify(p.ask));
    check(`${t.key} key has no false hint`, P.diagnose(p, ans) === null || p.ask.every((f) => P.grade(f, ans[f.id]).ok));
  }
}
{
  // a worked check of each diagnosis
  let p = P.makeProblem('sar-quat', rnd);
  const sf = [p.q[3], p.q[0], p.q[1], p.q[2]];
  check('scalar-first slip is named', /scalar last/.test(P.diagnose(p, { q1: sf[0], q2: sf[1], q3: sf[2], q4: sf[3] }) || ''));
  for (;;) { p = P.makeProblem('quat-sar', rnd); if (p.sar.u.some((v) => v < -0.05)) break; }
  const abs = p.sar.u.map(Math.abs);
  check('sign-loss slip is named', /positive/.test(P.diagnose(p, { ux: abs[0], uy: abs[1], uz: abs[2], theta: p.sar.theta }) || ''));
  p = P.makeProblem('dcm-ea', rnd);
  check('quadrant slip is named', /180/.test(P.diagnose(p, { alpha: p.ea.alpha + 180, beta: p.ea.beta, gamma: p.ea.gamma }) || ''));
  check('α given as −30 for 330 is accepted', P.grade({ kind: 'deg', wrap: true, value: 330 }, '-30').ok);
}


console.log('--- Test Prep: problems with a stop in between agree with a different route ---');
{
  const angWrap = (a, b) => Math.abs(((C.wrap360(a) - C.wrap360(b) + 540) % 360) - 180);
  for (let k = 0; k < 200; k++) {
    const sd = Math.floor(rnd() * 4294967296);
    // EA -> quaternion through [Q] and the SAR, versus the library's own Euler -> quaternion
    let p = P.problemFrom('ea-quat', sd);
    const lib = C.toCourseQuat(A.canonicalQuat(A.dcmToQuat(C.EAToQ(...p.given.ea, [3, 2, 1]))));
    const qk = p.q[3] < 0 ? p.q.map((v) => -v) : p.q;
    check('ea-quat key matches the library route', vdiff(qk, lib.map((v, i) => (lib[3] < 0 ? -v : v))) < 1e-9 && p.q[3] >= 0, JSON.stringify(p.given));
    // DCM -> quaternion key keeps q4 >= 0 and matches the library from the given (rounded) matrix
    p = P.problemFrom('dcm-quat', sd);
    const fromGiven = C.toCourseQuat(A.canonicalQuat(A.dcmToQuat(A.orthonormalize(p.given.Q))));
    check('dcm-quat key q4 >= 0', p.q[3] >= 0);
    check('dcm-quat key matches the library within grading tolerance', vdiff(p.q, fromGiven) < P.TOL.num, JSON.stringify([p.q, fromGiven]));
    // SAR -> EA through [Q], versus SAR -> quaternion -> library DCM -> EA
    p = P.problemFrom('sar-ea', sd);
    const viaQuat = C.QToEA(C.quatToQ(C.fromCourseQuat(C.SARToQuat(p.given.u, p.given.theta))), [3, 2, 1]);
    check('sar-ea key matches the quaternion route', angWrap(viaQuat.alpha, p.ea.alpha) < 1e-6 && Math.abs(viaQuat.beta - p.ea.beta) < 1e-6 && angWrap(viaQuat.gamma, p.ea.gamma) < 1e-6);
    // quaternion -> EA through the SAR and [Q], versus the library's quaternion -> DCM
    p = P.problemFrom('quat-ea', sd);
    const qn = p.given.q.map((v) => v / Math.hypot(...p.given.q));
    const direct = C.QToEA(C.quatToQ(C.fromCourseQuat(qn)), [3, 2, 1]);
    check('quat-ea key matches the direct route', angWrap(direct.alpha, p.ea.alpha) < 1e-6 && Math.abs(direct.beta - p.ea.beta) < 1e-6 && angWrap(direct.gamma, p.ea.gamma) < 1e-6);
    // quaternion -> DCM entries, versus the library
    p = P.problemFrom('quat-dcm', sd);
    const qd = p.given.q.map((v) => v / Math.hypot(...p.given.q));
    check('quat-dcm key matches the library', maxDiff(p.Q, C.quatToQ(C.fromCourseQuat(qd))) < 1e-9);
    // EA -> SAR, versus the SAR of the library's quaternion
    p = P.problemFrom('ea-sar', sd);
    const viaLib = C.quatToSAR(lib);
    check('ea-sar key matches the quaternion route', vdiff(p.sar.u, viaLib.u) < 1e-9 && Math.abs(p.sar.theta - viaLib.theta) < 1e-7, JSON.stringify([p.sar, viaLib]));
  }
}
console.log('--- Test Prep: a code always gives the same problem ---');
for (const t of P.TYPES) {
  for (let k = 0; k < 20; k++) {
    const sd = Math.floor(rnd() * 4294967296);
    const code = P.problemCode(t.key, sd);
    const back = P.parseCode(code);
    check(`${t.key} code round-trips`, back && back.type === t.key && back.seed === sd, code);
    check(`${t.key} same code, same problem`, JSON.stringify(P.problemFrom(t.key, sd)) === JSON.stringify(P.problemFrom(back.type, back.seed)));
  }
}
check('bad codes are refused', [null, '', 'nope', 'ea-dcm', 'ea-dcm.', 'xx-yy.12', 'ea-dcm.zzzzzzzz', 'ea-dcm.zzzzzzz'].every((c) => P.parseCode(c) === null));
{
  // the slips in the new problems get named too
  let p = P.problemFrom('ea-quat', 7);
  check('−q slip is named', /−q/.test(P.diagnose(p, Object.fromEntries(p.q.map((v, i) => [`q${i + 1}`, -v]))) || ''));
  for (let sd = 1; ; sd++) { p = P.problemFrom('ea-sar', sd); if (p.sar.u.some((v) => v < -0.05)) break; }
  check('sign-loss slip is named (EA → SAR)', /positive/.test(P.diagnose(p, { ux: Math.abs(p.sar.u[0]), uy: Math.abs(p.sar.u[1]), uz: Math.abs(p.sar.u[2]), theta: p.sar.theta }) || ''));
  p = P.problemFrom('sar-ea', 11);
  check('quadrant slip is named (SAR → EA)', /180/.test(P.diagnose(p, { alpha: p.ea.alpha + 180, beta: p.ea.beta, gamma: p.ea.gamma }) || ''));
  for (let sd = 1; ; sd++) { p = P.problemFrom('quat-dcm', sd); if (p.ask.some((f) => f.id[1] !== f.id[2] && Math.abs(f.value - p.Q[+f.id[2] - 1][+f.id[1] - 1]) > 0.05)) break; }
  const off = p.ask.find((f) => f.id[1] !== f.id[2]);
  check('swapped cell is named (QUAT → DCM)', /swapped/.test(P.diagnose(p, { [off.id]: p.Q[+off.id[2] - 1][+off.id[1] - 1] }) || ''));
}

console.log('--- edge cases ---');
{
  check('identity: θ = 0, no axis', C.QToSAR(A.quatToDCM([1, 0, 0, 0])).u === null);
  for (const ax of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0, -1, 0], [0.6, -0.8, 0], [-0.48, 0.6, -0.64]]) {
    const r = C.QToSAR(C.SARToQ(ax, 180));
    const big = [0, 1, 2].reduce((b, i) => (Math.abs(ax[i]) > Math.abs(ax[b]) ? i : b), 0);
    const want = ax[big] < 0 ? ax.map((v) => -v) : ax;
    check(`180° about ${JSON.stringify(ax)}`, Math.abs(r.theta - 180) < 1e-9 && vdiff(r.u, want) < 1e-9, JSON.stringify(r));
    const qc = C.toCourseQuat(A.dcmToQuat(C.SARToQ(ax, 180)));
    check(`180° quaternion tie-break ${JSON.stringify(ax)}`, vdiff(qc, [...want, 0]) < 1e-9, JSON.stringify(qc));
  }
  for (const th of [179.99, 179.9999, 0.001]) {
    const ax = [0.267, -0.535, 0.802].map((v) => v / Math.hypot(0.267, -0.535, 0.802));
    const r = C.QToSAR(C.SARToQ(ax, th));
    check(`θ = ${th}° keeps axis sign`, Math.abs(r.theta - th) < 1e-6 && vdiff(r.u, ax) < 1e-4, JSON.stringify(r));
  }
  check('wrap360(-30) = 330', Math.abs(C.wrap360(-30) - 330) < 1e-12);
  check('wrap360(360) = 0', C.wrap360(360) === 0);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
