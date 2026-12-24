/**
 * ownProblem.js: turn numbers from someone's own homework into the same
 * problem shape Test Prep uses, so grade() and diagnose() work on them too.
 */
import { orthonormalize, orthogonalityError } from "./attitude.js";
import { EAToQ, QToEA, QToSAR, SARToQ, SARToQuat, quatToSAR } from "./course.js";

export const FAMILIES = ["euler", "dcm", "sar", "quat"];
const SHORT = { euler: "ea", dcm: "dcm", sar: "sar", quat: "quat" };
const SEQ = [3, 2, 1];

const deg = (id, label, value, wrap = false) => ({ id, label, value, kind: "deg", wrap });
const num = (id, label, value, color) => ({ id, label, value, kind: "num", color });

const det = (M) => M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);

/** The boxes each family asks for, filled from one attitude. */
export function fieldsFor(family, { Q, ea, sar, q }) {
  if (family === "euler") return [deg("alpha", "α", ea.alpha, true), deg("beta", "β", ea.beta), deg("gamma", "γ", ea.gamma, true)];
  if (family === "dcm") return [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => num(`Q${r + 1}${c + 1}`, `Q${r + 1}${c + 1}`, Q[r][c], r)));
  if (family === "sar") return [num("ux", "u_x", sar.u[0], 0), num("uy", "u_y", sar.u[1], 1), num("uz", "u_z", sar.u[2], 2), deg("theta", "θ", sar.theta)];
  return [0, 1, 2, 3].map((i) => num(`q${i + 1}`, `q_${i + 1}`, q[i], i < 3 ? i : "q"));
}

/**
 * @param from, to  two of FAMILIES
 * @param given     { ea: [α, β, γ] } | { Q } | { u, theta } | { q }  (course notation, degrees)
 * @returns { ok: true, problem } or { ok: false, message }
 */
export function ownProblem(from, to, given) {
  let Q;
  if (from === "euler") Q = EAToQ(...given.ea, SEQ);
  if (from === "dcm") {
    const err = orthogonalityError(given.Q);
    if (err > 0.02) return { ok: false, message: "Those nine numbers aren't a rotation matrix. Each row needs length 1, and the rows must be perpendicular." };
    if (det(given.Q) < 0) return { ok: false, message: "That matrix is a mirror image, not a rotation. Its determinant is −1, so check the signs of one row." };
    Q = orthonormalize(given.Q);
  }
  if (from === "sar") {
    if (Math.hypot(...given.u) < 1e-6) return { ok: false, message: "The axis û can't be all zeros." };
    Q = SARToQ(given.u, given.theta);
  }
  if (from === "quat") {
    if (Math.hypot(...given.q) < 1e-6) return { ok: false, message: "A quaternion can't be all zeros." };
    const s = quatToSAR(given.q);
    Q = s.u ? SARToQ(s.u, s.theta) : [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  }
  const sar = QToSAR(Q);
  if (!sar.u) return { ok: false, message: "That's no rotation at all, so there's nothing to convert." };
  const parts = { Q, ea: QToEA(Q, SEQ), sar, q: SARToQuat(sar.u, sar.theta) };
  return { ok: true, problem: { type: `${SHORT[from]}-${SHORT[to]}`, given, ...parts, ask: fieldsFor(to, parts) } };
}
