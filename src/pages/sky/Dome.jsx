import { useMemo } from "react";
import { apply, azEl, j2000ToEnu } from "../../lib/frames.js";
import { RAD } from "../../lib/attitude.js";
import { figures, starTable } from "../../data/stars.js";

const R = 100;
/** The whole sky as a circle: straight up in the middle, the horizon around the edge, north at the top and east on the left. */
const spot = (az, el) => { const r = R * (1 - el / (Math.PI / 2)); return [-r * Math.sin(az), -r * Math.cos(az)]; };
const FIGS = figures();

export default function Dome({ ms, site, up, picked, path, onPick, sun }) {
  // the stars move slowly: once every half minute is plenty
  const beat = Math.round(ms / 30000) * 30000, { lat, lon, h } = site;
  const sky = useMemo(() => {
    const Q = j2000ToEnu(beat, { lat, lon, h }), t = starTable(beat), stars = [], lines = [];
    for (let i = 0; i < t.n && t.mag[i] < 3.7; i++) { const a = azEl(apply(Q, [t.v[3 * i], t.v[3 * i + 1], t.v[3 * i + 2]])); if (a.el > 0) stars.push([...spot(a.az, a.el), Math.max(0.35, 1.75 - 0.36 * t.mag[i])]); }
    for (const f of FIGS) for (const l of f.lines) { let was = null; for (const u of l) { const a = azEl(apply(Q, u)), p = a.el > 0 ? spot(a.az, a.el) : null; if (p && was) lines.push([was, p]); was = p; } }
    return { stars, lines };
  }, [beat, lat, lon, h]);
  const few = up.length <= 40, crowd = up.length > 200;
  return (
    <svg className={`sky-dome${sun > -6 * RAD ? " is-day" : ""}${crowd ? " is-crowd" : ""}`} viewBox="-116 -116 232 232" role="group" aria-label="The sky above you. North is at the top and east is on the left, the way it looks when you lie on your back.">
      <circle className="sky-disc" r={R} />
      <g className="sky-rings" aria-hidden="true"><circle r={R * 2 / 3} /><circle r={R / 3} /><path d="M-100,0 H100 M0,-100 V100" /></g>
      <g className="sky-domefigs" aria-hidden="true">{sky.lines.map(([a, b], i) => <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />)}</g>
      <g className="sky-stars" aria-hidden="true">{sky.stars.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}</g>
      <g className="sky-winds" aria-hidden="true"><text y={-105}>N</text><text x={-108} y={2.8}>E</text><text y={111}>S</text><text x={108} y={2.8}>W</text><text className="is-small" x={3} y={-R * 2 / 3 + 7}>30°</text><text className="is-small" x={3} y={-R / 3 + 7}>60°</text></g>
      {path.length > 1 && <Path path={path} />}
      {up.map((a) => {
        const [x, y] = spot(a.az, a.el), on = picked === a.sat.id;
        return (
          <g key={a.sat.id} className={`sky-dot${on ? " is-on" : ""}${a.lit ? "" : " is-dark"}`} onClick={() => onPick(a.sat.id)}>
            {few && <circle className="sky-touch" cx={x} cy={y} r={8} />}
            <circle cx={x} cy={y} r={on ? 3.1 : few ? 2 : crowd ? 0.75 : 1} />
            {(on || (few && up.length <= 9)) && <text x={x + (x > 40 ? -5 : 5)} y={y + 2.4} textAnchor={x > 40 ? "end" : "start"}>{a.sat.name}</text>}
          </g>
        );
      })}
    </svg>
  );
}

/** A pass across the sky, with a mark every minute and an arrow where it's going. */
function Path({ path }) {
  const pts = path.map((p) => spot(p.az, p.el)), d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(2)},${p[1].toFixed(2)}`).join("");
  const n = pts.length, a = pts[n - 2], b = pts[n - 1], turn = Math.atan2(b[1] - a[1], b[0] - a[0]) / RAD;
  return (
    <g className="sky-path" aria-hidden="true">
      <path d={d} />
      {path.map((p, i) => (p.tick ? <circle key={i} cx={pts[i][0]} cy={pts[i][1]} r={1.1} /> : null))}
      <path className="is-head" d="M-4,-2.6 L0,0 L-4,2.6" transform={`translate(${b[0]},${b[1]}) rotate(${turn})`} />
    </g>
  );
}
