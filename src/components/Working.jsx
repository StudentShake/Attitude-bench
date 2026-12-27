import { Mat } from "./Mat.jsx";
import { useTheme } from "../lib/theme.js";
import { fmt as f } from "../lib/format.js";

const NAME = { euler: "EA", dcm: "[Q]", sar: "SAR", quat: "q" };

/* ---------- the working, from the same library ---------- */

/* pieces of working, reused by the problems with a stop in between */
const wkMatrix = (Q, T, lead) => [<>{lead}</>, <Mat rows={Q} digits={4} color={(r) => T.axis[r]} />];
const wkEA = (Q, ea) => [
  <>β = sin⁻¹(−Q₁₃) = sin⁻¹({f(-Q[0][2])}) = <b>{f(ea.beta, 2)}°</b></>,
  <>α = atan2(Q₁₂, Q₁₁) = atan2({f(Q[0][1])}, {f(Q[0][0])}) → <b>{f(ea.alpha, 2)}°</b></>,
  <>γ = atan2(Q₂₃, Q₃₃) = atan2({f(Q[1][2])}, {f(Q[2][2])}) → <b>{f(ea.gamma, 2)}°</b></>,
  <span className="dim">α and γ are put between 0° and 360°.</span>,
];
const wkSARfromQ = (Q, sar) => {
  const tr = Q[0][0] + Q[1][1] + Q[2][2], g = 2 * Math.sin(sar.theta * Math.PI / 180);
  return [
    <>θ = cos⁻¹((tr − 1)/2) = cos⁻¹(({f(tr)} − 1)/2) = <b>{f(sar.theta, 2)}°</b></>,
    <>2 sin θ = {f(g)}</>,
    <>u<sub>x</sub> = (Q₂₃ − Q₃₂)/(2 sin θ) = <b>{f(sar.u[0])}</b>, u<sub>y</sub> = (Q₃₁ − Q₁₃)/(2 sin θ) = <b>{f(sar.u[1])}</b>, u<sub>z</sub> = (Q₁₂ − Q₂₁)/(2 sin θ) = <b>{f(sar.u[2])}</b></>,
  ];
};
const wkQuatFromSAR = (sar, q) => {
  const h = sar.theta / 2, s = Math.sin(h * Math.PI / 180);
  return [
    <>θ/2 = {f(h, 2)}°, sin(θ/2) = {f(s)}, cos(θ/2) = {f(q[3])}</>,
    <>q = [ û sin(θ/2) ; cos(θ/2) ] = [ <b>{q.map((v) => f(v)).join(",  ")}</b> ]</>,
  ];
};
const wkSARfromQuat = (q, sar) => {
  const s = Math.sin(sar.theta * Math.PI / 360);
  return [
    <>θ = 2 cos⁻¹(q₄) = 2 cos⁻¹({f(q[3])}) = <b>{f(sar.theta, 2)}°</b></>,
    <>sin(θ/2) = {f(s)}, so û = (q₁, q₂, q₃)/sin(θ/2) = <b>({sar.u.map((v) => f(v)).join(", ")})</b></>,
  ];
};
const stop = (n, from, to) => <div className="wk-stop">Step {n}: {NAME[from]} → {NAME[to]}</div>;

export default function Working({ p }) {
  const T = useTheme();
  const lines = [];
  const add = (arr) => lines.push(...arr);
  const g = p.given;
  switch (p.type) {
    case "ea-dcm":
      add(wkMatrix(p.Q, T, <>[Q] = R<sub>1</sub>(γ) R<sub>2</sub>(β) R<sub>3</sub>(α), multiplied out with the 3-2-1 matrix:</>));
      break;
    case "dcm-ea":
      add(wkEA(g.Q, p.ea));
      break;
    case "dcm-sar":
      add(wkSARfromQ(g.Q, p.sar));
      break;
    case "sar-quat":
      add(wkQuatFromSAR({ u: g.u, theta: g.theta }, p.q));
      break;
    case "quat-sar":
      add(wkSARfromQuat(g.q, p.sar));
      break;
    case "sar-dcm":
      add(wkMatrix(p.Q, T, <>Plug û and θ into the SAR matrix:</>));
      break;
    /* with a stop in between */
    case "ea-sar":
      lines.push(stop(1, "euler", "dcm")); add(wkMatrix(p.Q, T, <>[Q] = R<sub>1</sub>(γ) R<sub>2</sub>(β) R<sub>3</sub>(α):</>));
      lines.push(stop(2, "dcm", "sar")); add(wkSARfromQ(p.Q, p.sar));
      break;
    case "sar-ea":
      lines.push(stop(1, "sar", "dcm")); add(wkMatrix(p.Q, T, <>Plug û and θ into the SAR matrix:</>));
      lines.push(stop(2, "dcm", "euler")); add(wkEA(p.Q, p.ea));
      break;
    case "dcm-quat":
      lines.push(stop(1, "dcm", "sar")); add(wkSARfromQ(g.Q, p.sar));
      lines.push(stop(2, "sar", "quat")); add(wkQuatFromSAR(p.sar, p.q));
      break;
    case "quat-dcm":
      lines.push(stop(1, "quat", "sar")); add(wkSARfromQuat(g.q, p.sar));
      lines.push(stop(2, "sar", "dcm")); add(wkMatrix(p.Q, T, <>Plug û and θ into the SAR matrix:</>));
      break;
    case "ea-quat":
      lines.push(stop(1, "euler", "dcm")); add(wkMatrix(p.Q, T, <>[Q] = R<sub>1</sub>(γ) R<sub>2</sub>(β) R<sub>3</sub>(α):</>));
      lines.push(stop(2, "dcm", "sar")); add(wkSARfromQ(p.Q, p.sar));
      lines.push(stop(3, "sar", "quat")); add(wkQuatFromSAR(p.sar, p.q));
      break;
    case "quat-ea":
      lines.push(stop(1, "quat", "sar")); add(wkSARfromQuat(g.q, p.sar));
      lines.push(stop(2, "sar", "dcm")); add(wkMatrix(p.Q, T, <>Plug û and θ into the SAR matrix:</>));
      lines.push(stop(3, "dcm", "euler")); add(wkEA(p.Q, p.ea));
      break;
    default:
  }
  return <div className="working">{lines.map((l, i) => <div key={i}>{l}</div>)}</div>;
}
