/**
 * quatOps.js: the few quaternion steps the interface needs for dragging and
 * turning, so pages don't have to load Three.js for them. Library order
 * (scalar first). Conversions stay in attitude.js.
 */
import { M1, M2, M3, mul, quatToDCM, dcmToQuat, canonicalQuat, normalizeQuat, RAD } from "./attitude.js";

const M = [M1, M2, M3];

/** Hamilton product a ⊗ b. */
export const qmul = (a, b) => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
  a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
  a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
];

/** Apply a drag, given as a small rotation in inertial axes with w, x, y, z. */
export const applyDrag = (q, dq) => canonicalQuat(normalizeQuat(qmul([dq.w, dq.x, dq.y, dq.z], q)));

/** Turn about one body axis (0 = x, 1 = y, 2 = z) by some degrees: Q′ = Rᵢ(δ) Q. */
export const turnBody = (q, axis, degrees) => canonicalQuat(dcmToQuat(mul(M[axis](degrees * RAD), quatToDCM(q))));

/** Small rotation about an inertial axis, in the shape applyDrag wants. */
export function smallTurn(axis, radians) {
  const n = Math.hypot(...axis) || 1, s = Math.sin(radians / 2) / n;
  return { w: Math.cos(radians / 2), x: axis[0] * s, y: axis[1] * s, z: axis[2] * s };
}
