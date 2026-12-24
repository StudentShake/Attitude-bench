import { useRef } from "react";
import { useTheme } from "../lib/theme.js";
import { meshQuat, rotateByXYZW } from "../lib/course.js";
import { smallTurn } from "../lib/quatOps.js";

/**
 * The same scene as Viewport.jsx, drawn as plain SVG. It stands in while the
 * 3D code loads, and takes over for good when a browser can't draw WebGL, so
 * a page is never blank and the numbers always have a picture beside them.
 */

const D2R = Math.PI / 180;
const VIEW = { az: 38 * D2R, el: 22 * D2R };
const E = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const scale3 = (v, k) => v.map((c) => c * k);
const add = (a, b) => a.map((c, i) => c + b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/* the craft as flat faces: [points, colour key, normal] in body axes */
const box = (c, h) => {
  const f = [];
  for (let i = 0; i < 3; i++) for (const s of [1, -1]) {
    const j = (i + 1) % 3, k = (i + 2) % 3;
    const p = (a, b) => { const v = [0, 0, 0]; v[i] = s * h[i]; v[j] = a * h[j]; v[k] = b * h[k]; return add(c, v); };
    const n = [0, 0, 0]; n[i] = s;
    f.push([[p(1, 1), p(-1, 1), p(-1, -1), p(1, -1)], n]);
  }
  return f;
};
const DISH = Array.from({ length: 20 }, (_, i) => [0.98, 0.33 * Math.cos((i / 20) * 2 * Math.PI), 0.33 * Math.sin((i / 20) * 2 * Math.PI)]);
const FACES = [
  ...box([0, 0, 0], [0.55, 0.5, 0.5]).map(([p, n]) => ({ p, n, c: "bus" })),
  ...[-1, 1].flatMap((s) => box([0, s * 1.62, 0], [0.45, 0.95, 0.02]).filter(([, n]) => n[2]).map(([p, n]) => ({ p, n, c: "panel" }))),
  { p: DISH, n: [1, 0, 0], c: "dish", both: true },
  ...box([-0.22, 0.2, 0.62], [0.11, 0.11, 0.13]).map(([p, n]) => ({ p, n, c: "frame" })),
];
const shade = (hex, k) => `rgb(${[16, 8, 0].map((n) => Math.round(((hex >> n) & 255) * k)).join(" ")})`;

export default function FlatView({ quat, sar = null, showInertial = true, showBody = true, craft = "solid", highlight = null, view = VIEW, onDrag, note }) {
  const T = useTheme();
  const last = useRef(null);
  const [ca, sa, ce, se] = [Math.cos(view.az), Math.sin(view.az), Math.cos(view.el), Math.sin(view.el)];
  const eye = [ce * ca, ce * sa, se], right = [-sa, ca, 0], up = cross(eye, right);
  const K = 46;
  const P = (v) => [dot(v, right) * K, -dot(v, up) * K];
  const at = (v) => P(v).map((n) => n.toFixed(1)).join(",");
  const m = meshQuat(quat);
  const B = (v) => rotateByXYZW(m, v);

  const faces = FACES.map((f) => {
    const p = f.p.map(B), n = B(f.n), facing = dot(n, eye);
    const mid = p.reduce((a, b) => add(a, b), [0, 0, 0]).map((c) => c / p.length);
    return { ...f, p, facing, depth: dot(mid, eye), light: 0.62 + 0.38 * Math.max(0, dot(n, [0.45, -0.25, 0.85])) };
  }).filter((f) => f.both || f.facing > 0).sort((a, b) => a.depth - b.depth);

  const arrow = (tip, col, on) => {
    const [x, y] = P(tip), len = Math.hypot(x, y) || 1, ux = x / len, uy = y / len;
    return (
      <g opacity={on ? 1 : 0.25}>
        <line x1="0" y1="0" x2={x - ux * 8} y2={y - uy * 8} stroke={col} strokeWidth="3" strokeLinecap="round" />
        <polygon points={`${x},${y} ${x - ux * 12 - uy * 5},${y - uy * 12 + ux * 5} ${x - ux * 12 + uy * 5},${y - uy * 12 - ux * 5}`} fill={col} />
      </g>
    );
  };
  const letter = { fontFamily: "'Times New Roman', Georgia, serif", fontStyle: "italic", fontWeight: 700 };

  const down = (e) => { if (!onDrag) return; last.current = [e.clientX, e.clientY]; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e) => {
    if (!last.current) return;
    const dx = e.clientX - last.current[0], dy = e.clientY - last.current[1];
    last.current = [e.clientX, e.clientY];
    if (dx) onDrag(smallTurn(up, dx * 0.009));
    if (dy) onDrag(smallTurn(right, dy * 0.009));
  };
  const end = () => { last.current = null; };

  return (
    <div className="flat-view">
      <svg viewBox="-200 -165 400 330" aria-hidden="true" onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
        style={{ cursor: onDrag ? "grab" : "default", touchAction: "pan-y" }}>
        {showInertial && E.map((e, i) => (
          <g key={i}>
            <line x1="0" y1="0" x2={P(scale3(e, 2.75))[0]} y2={P(scale3(e, 2.75))[1]} stroke={T.axis[i]} strokeWidth="1.5" strokeDasharray="5 5" opacity=".7" />
            <text x={P(scale3(e, 3))[0]} y={P(scale3(e, 3))[1] + 5} textAnchor="middle" fill={T.inertial} style={{ ...letter, fontSize: 15 }}>{"XYZ"[i]}</text>
          </g>
        ))}
        {sar && sar.angle > 1e-4 && (
          <line x1={-P(scale3(sar.axis, 3.2))[0]} y1={-P(scale3(sar.axis, 3.2))[1]} x2={P(scale3(sar.axis, 3.2))[0]} y2={P(scale3(sar.axis, 3.2))[1]} stroke={T.rep.sar} strokeWidth="2.5" />
        )}
        {craft !== "hidden" && faces.map((f, i) => (
          <polygon key={i} points={f.p.map(at).join(" ")} fill={craft === "ghost" ? "none" : shade(T.craft[f.c], f.light)}
            stroke={craft === "ghost" ? T.inertial : "rgba(0,0,0,.35)"} strokeWidth="0.8" />
        ))}
        {showBody && E.map((e, i) => {
          const tip = B(scale3(e, 2.5)), lab = P(B(scale3(e, 2.9)));
          return (
            <g key={i}>
              {arrow(tip, T.axis[i], highlight === null || highlight === i)}
              <text x={lab[0]} y={lab[1] + 5} textAnchor="middle" fill={T.axis[i]} style={{ ...letter, fontSize: 18 }}>
                {"xyz"[i]}<tspan dy="4" style={{ fontSize: 10, fontStyle: "normal", fontFamily: "var(--sans)" }}>B</tspan>
              </text>
            </g>
          );
        })}
      </svg>
      {note && <p className="flat-note">{note}</p>}
    </div>
  );
}
