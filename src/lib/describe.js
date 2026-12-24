import { quatToQ, QToEA, QToSAR } from "./course.js";

/** The attitude in words, for screen readers. */
export function sayAttitude(quat) {
  const Q = quatToQ(quat), ea = QToEA(Q, [3, 2, 1]), sar = QToSAR(Q);
  const n = (v) => `${(Math.round(v * 10) / 10).toString().replace("-", "minus ")} degrees`;
  if (!sar.u) return "The body axes are lined up with the inertial axes.";
  return `3-2-1 angles: alpha ${n(ea.alpha)}, beta ${n(ea.beta)}, gamma ${n(ea.gamma)}. As a single turn: ${n(sar.theta)}.`;
}

/** What the 3D view draws until someone changes it in the View menu. */
export const VIEW_DEFAULT = { body: true, inertial: true, sar: true, rings: true, craft: "solid" };
