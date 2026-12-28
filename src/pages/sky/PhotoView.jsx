import { useEffect, useMemo, useRef, useState } from "react";
import { apply, project } from "../../lib/frames.js";
import { figures, starName } from "../../data/stars.js";

/** Lines of the constellation figures that cross the picture. */
function linesIn({ Q, lens }, w, h) {
  const out = [], on = (p) => p[0] > -w * 0.15 && p[1] > -h * 0.15 && p[0] < w * 1.15 && p[1] < h * 1.15;
  for (const fig of figures()) for (const line of fig.lines) {
    let was = null;
    for (const u of line) {
      const c = apply(Q, u), p = c[2] > 0.12 ? project(lens, c) : null;
      if (p && was && (on(p) || on(was))) out.push([was, p]);
      was = p;
    }
  }
  return out;
}

/** Names that fit: brightest first, and none on top of another. */
function labelsFor(matches, k, w, most) {
  const out = [], hit = (b) => out.some((o) => Math.abs(o.x - b.x) < (o.wide + b.wide) / 2 + 6 * k && Math.abs(o.y - b.y) < 17 * k);
  for (const m of [...matches].sort((a, b) => a.star - b.star)) {
    const text = starName(m.star);
    if (!text) continue;
    const wide = text.length * 7 * k, right = m.x + 12 * k + wide < w, b = { x: right ? m.x + 12 * k + wide / 2 : m.x - 12 * k - wide / 2, y: m.y, wide, text, right, m };
    if (!hit(b)) out.push(b);
    if (out.length >= most) break;
  }
  return out;
}

/**
 * The photo with what was found drawn over it.
 * @param stage  0 nothing, 1 every spot, 2 the two-star guess, 3 the fitted sky
 */
export default function PhotoView({ photo, stage, spots, answer, sats = [], show, label, children }) {
  const canvas = useRef(null), box = useRef(null), [k, setK] = useState(3); // k: photo pixels in one CSS pixel
  const { w, h } = photo;
  useEffect(() => {
    const c = canvas.current;
    c.width = w; c.height = h;
    c.getContext("2d").putImageData(new ImageData(photo.data, w, h), 0, 0);
  }, [photo, w, h]);
  useEffect(() => {
    const read = () => { const r = box.current?.clientWidth; if (r) setK(w / r); };
    read();
    const o = new ResizeObserver(read);
    o.observe(box.current);
    return () => o.disconnect();
  }, [w]);

  const ok = answer?.ok, lines = useMemo(() => (ok ? linesIn(answer, w, h) : []), [ok, answer, w, h]);
  const labels = useMemo(() => (ok ? labelsFor(answer.matches, k, w, w / k > 520 ? 16 : 11) : []), [ok, answer, k, w]);
  const first = ok && answer.guess?.stars;

  return (
    <div className="sky-photo" ref={box} style={{ aspectRatio: `${w} / ${h}` }}>
      <canvas ref={canvas} className={photo.practice ? "is-drawn" : undefined} role="img" aria-label={label} />
      <svg viewBox={`0 0 ${w} ${h}`} aria-hidden="true" style={{ fontSize: 13 * k }}>
        {stage === 1 && <g className="sky-ring">{spots.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={(3.5 + Math.min(5, Math.sqrt(s.area) * 0.35)) * k} strokeWidth={1.2 * k} style={{ "--i": Math.min(i, 60) }} />)}</g>}
        {stage === 2 && first && (
          <g className="sky-guess">
            <line x1={first[0].x} y1={first[0].y} x2={first[1].x} y2={first[1].y} strokeWidth={1.6 * k} />
            {answer.guess.rest.map((s, i) => <circle key={i} className={s.hit ? "is-hit" : "is-miss"} cx={s.x} cy={s.y} r={7 * k} strokeWidth={1.5 * k} strokeDasharray={s.hit ? undefined : `${3 * k} ${3 * k}`} />)}
            {first.map((s) => { const left = s.x > w * 0.68; return <g key={s.star}><circle className="is-lead" cx={s.x} cy={s.y} r={11 * k} strokeWidth={2.4 * k} /><text x={s.x + (left ? -17 : 17) * k} y={s.y + 4.5 * k} textAnchor={left ? "end" : "start"} strokeWidth={3.5 * k}>{starName(s.star)}?</text></g>; })}
          </g>
        )}
        {stage === 3 && ok && (
          <g>
            {show.figures && <g className="sky-figs" strokeWidth={1.3 * k}>{lines.map(([a, b], i) => <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />)}</g>}
            {show.names && <g className="sky-names" strokeWidth={3.5 * k}>{labels.map((b) => <text key={b.m.star} x={b.m.x + (b.right ? 10 : -10) * k} y={b.m.y + 4.5 * k} textAnchor={b.right ? "start" : "end"}>{b.text}</text>)}</g>}
            {show.sats && sats.map((s) => <Streak key={s.sat.id} s={s} k={k} w={w} />)}
            {show.axes && <Axes k={k} w={w} h={h} />}
          </g>
        )}
      </svg>
      {children}
    </div>
  );
}

/** Where a satellite should be, from the shutter opening to it closing. The arrow is the way it went. */
function Streak({ s, k, w }) {
  const p = s.path.filter(Boolean);
  if (p.length < 2) return null;
  const a = p[0], b = p[p.length - 1], long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / long, (b[1] - a[1]) / long], n = [-u[1], u[0]], r = 7 * k, pad = 5 * k;
  const at = (t, side) => `${a[0] + u[0] * t + n[0] * side},${a[1] + u[1] * t + n[1] * side}`;
  const left = b[0] > w * 0.62, tip = long + pad + 9 * k, hit = s.off?.spot, m = s.mid.px, gap = hit ? Math.hypot(hit.x - m[0], hit.y - m[1]) : 0;
  return (
    <g className={`sky-sat${s.mid.lit ? "" : " is-dark"}`} strokeWidth={1.7 * k}>
      <path d={`M${at(-pad, -r)} L${at(long + pad, -r)} M${at(-pad, r)} L${at(long + pad, r)} M${at(tip - 6 * k, -5 * k)} L${at(tip, 0)} L${at(tip - 6 * k, 5 * k)}`} />
      {gap > 12 * k && <path className="is-off" d={`M${m[0]},${m[1]} L${hit.x},${hit.y}`} strokeDasharray={`${4 * k} ${3 * k}`} />}
      <text x={(a[0] + b[0]) / 2 + (left ? -15 : 15) * k} y={(a[1] + b[1]) / 2 + 4.5 * k} textAnchor={left ? "end" : "start"} strokeWidth={3.5 * k}>{s.sat.name}</text>
    </g>
  );
}

/** The camera's own axes: x to the right, y down, and z straight into the picture. */
function Axes({ k, w, h }) {
  const x = w / 2, y = h / 2, n = 46 * k;
  return (
    <g className="sky-axes" strokeWidth={2.4 * k}>
      <path className="is-x" d={`M${x},${y} H${x + n} m${-7 * k},${-5 * k} l${7 * k},${5 * k} l${-7 * k},${5 * k}`} />
      <path className="is-y" d={`M${x},${y} V${y + n} m${-5 * k},${-7 * k} l${5 * k},${7 * k} l${5 * k},${-7 * k}`} />
      <circle className="is-z" cx={x} cy={y} r={6 * k} /><path className="is-z" d={`M${x - 4.2 * k},${y - 4.2 * k} l${8.4 * k},${8.4 * k} m0,${-8.4 * k} l${-8.4 * k},${8.4 * k}`} />
      <text className="is-x" x={x + n + 7 * k} y={y + 5 * k} strokeWidth={3.5 * k}>x</text><text className="is-y" x={x + 8 * k} y={y + n + 6 * k} strokeWidth={3.5 * k}>y</text><text className="is-z" x={x - 12 * k} y={y - 9 * k} textAnchor="end" strokeWidth={3.5 * k}>z</text>
    </g>
  );
}
