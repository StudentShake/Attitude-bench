import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useDragControls } from "motion/react";
import { Reorder } from "motion/react-m";
import { stateAt, SECONDS } from "../lib/scenes.js";
import { fmt, clock } from "../lib/format.js";
import { SLIDE, STILL } from "../lib/motion.js";

/** A round tick spacing that gives roughly the wanted number of ticks. */
function tickStep(span, wanted) {
  return [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 240].find((s) => span / s <= wanted) || 480;
}

/** Rate against time. Both the curve and the limit come from the same functions the 3D view plays. */
function RateGraph({ ready, span, limit }) {
  const W = 1000, H = 60;
  const { pts, top } = useMemo(() => {
    const n = 420, p = [];
    for (let i = 0; i <= n; i++) p.push([(i / n) * ready.total, 0]);
    for (const s of ready.scenes) p.push([s.t0 + 1e-6, 0], [s.t1 - 1e-6, 0]);
    p.sort((a, b) => a[0] - b[0]);
    for (const q of p) q[1] = stateAt(ready, q[0]).rate;
    return { pts: p, top: Math.max(1, limit ? limit * 1.25 : 0, ...p.map((q) => q[1] * 1.08)) };
  }, [ready, limit]);
  const x = (t) => (t / span) * W, y = (r) => H - (r / top) * H;
  const line = pts.map(([t, r], i) => `${i ? "L" : "M"}${x(t).toFixed(1)} ${y(r).toFixed(1)}`).join("");
  const peak = Math.max(0, ...ready.scenes.map((s) => s.peak));
  return (
    <div className="tl-graph">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img"
        aria-label={`Turn rate over time. Highest ${fmt(peak, 1)} degrees per second${limit ? `, limit ${fmt(limit, 1)}` : ""}.`}>
        {limit > 0 && peak > limit && <clipPath id="over"><rect x="0" y="-10" width={W} height={Math.max(0, y(limit) + 10)} /></clipPath>}
        <path d={`${line}L${x(ready.total)} ${H}L0 ${H}Z`} className="tl-fill" />
        {limit > 0 && peak > limit && <path d={`${line}L${x(ready.total)} ${H}L0 ${H}Z`} className="tl-over" clipPath="url(#over)" />}
        <path d={line} className="tl-line" vectorEffect="non-scaling-stroke" />
        {limit > 0 && <line x1="0" x2={W} y1={y(limit)} y2={y(limit)} className="tl-limit" vectorEffect="non-scaling-stroke" />}
      </svg>
      {limit > 0 && <span className="tl-tag" style={{ top: `${(y(limit) / H) * 100}%` }}>limit {fmt(limit, limit % 1 ? 1 : 0)}°/s</span>}
    </div>
  );
}

const HOME = { bounceStiffness: 700, bounceDamping: 52 }; // a released block settles in about a quarter of a second

/** One scene. Click to select, drag to reorder, drag the right edge to change its length. */
function Block({ s, width, on, over, sliding, act }) {
  const drag = useDragControls();
  const down = useRef(0);
  const name = s.name || `Scene ${s.index + 1}`;
  return (
    <Reorder.Item value={s.id} as="li" layout="position" tabIndex={undefined} dragListener={false} dragControls={drag} dragTransition={HOME} style={{ width }} transition={{ layout: sliding ? SLIDE : STILL }}
      onDragStart={() => act.current.onSelect(s.id)} onDragEnd={() => act.current.onOrderEnd()}>
      <button type="button" className={`tl-block${on ? " on" : ""}${s.legs.length ? "" : " rest"}${over ? " over" : ""}`} aria-pressed={on} title={name}
        onPointerDown={(e) => { down.current = e.clientX; if (e.button === 0) drag.start(e); }}
        onClick={(e) => { if (!e.detail || Math.abs(e.clientX - down.current) < 5) act.current.onSelect(s.id); }} onKeyDown={(e) => act.current.onKey(e, s)}>
        <b>{s.index + 1}</b> <span className="tl-name">{name}</span>
        <span className="sr-only">, {fmt(s.seconds, 1)} seconds{over ? ", over the rate limit" : ""}</span>{over && <span className="tl-warn" aria-hidden="true">!</span>}
      </button>
      <span className="tl-edge" onPointerDown={(e) => act.current.resize(e, s)} aria-hidden="true" />
    </Reorder.Item>
  );
}

/** The row of scenes. It only redraws when the plan or the selection changes, not on every frame of playback. */
const Blocks = memo(function Blocks({ scenes, span, sel, limit, sliding, act }) {
  const ids = scenes.map((s) => s.id);
  return (
    <Reorder.Group as="ol" axis="x" values={ids} onReorder={(order) => act.current.onOrder(order)} className="tl-blocks" aria-label="Scenes">
      {scenes.map((s) => <Block key={s.id} s={s} width={`${(s.seconds / span) * 100}%`} on={sel === s.id} over={limit > 0 && s.peak > limit + 1e-6} sliding={sliding} act={act} />)}
    </Reorder.Group>
  );
});

/**
 * Scenes as blocks on one time axis, with the turn rate under them.
 * Everything a pointer can do here can also be done from the inspector or the keyboard.
 */
export default function Timeline({ ready, t, onSeek, sel, onSelect, onSeconds, onSecondsEnd, onMove, onOrder, onOrderEnd, onRemove, limit, ticks: wanted }) {
  const area = useRef(null);
  const [hold, setHold] = useState(null); // while an edge is dragged the scale stays put, so the edge follows the pointer
  const total = ready.total;
  const span = hold ? Math.max(hold, total) : Math.max(total, 1);
  const pct = (s) => `${(s / span) * 100}%`;
  const step = tickStep(span, wanted);
  const all = Array.from({ length: Math.floor(span / step + 1e-6) + 1 }, (_, i) => i * step);
  // the last label is written to the left of its tick, so the one before it may need to step aside
  const last = all[all.length - 1], ticks = all.filter((s) => s === last || last / span <= 0.93 || (last - s) / span > 1.1 / wanted);

  const resize = (e, s) => {
    e.preventDefault();
    e.stopPropagation();
    onSelect(s.id);
    const x0 = e.clientX, view = total * 1.2, perPx = view / area.current.clientWidth, el = e.currentTarget;
    setHold(view);
    el.setPointerCapture(e.pointerId);
    const move = (ev) => {
      const sec = Math.round((s.seconds + (ev.clientX - x0) * perPx) * 2) / 2;
      onSeconds(s, Math.max(SECONDS.min, Math.min(SECONDS.max, sec)));
    };
    const end = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", end);
      el.removeEventListener("pointercancel", end);
      setHold(null);
      onSecondsEnd();
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  };

  // blocks slide only when the order changes (dragged, moved or undone). While a length changes they keep up with the curve under them.
  const order = ready.scenes.map((s) => s.id).join(" ");
  const [drawn, setDrawn] = useState(order);
  const [sliding, setSliding] = useState(false);
  if (order !== drawn) {
    setDrawn(order);
    if (order.length === drawn.length) setSliding(true);
  }
  useEffect(() => {
    if (!sliding) return undefined;
    const id = setTimeout(() => setSliding(false), 400);
    return () => clearTimeout(id);
  }, [sliding, order]);

  // the blocks call these through a ref, so playback doesn't redraw them
  const act = useRef({});
  useEffect(() => {
    act.current = {
      onSelect, onOrder, onOrderEnd, resize,
      onKey: (e, s) => {
        if (e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { e.preventDefault(); onMove(s.id, e.key === "ArrowLeft" ? -1 : 1); }
        if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); onRemove(s.id); }
      },
    };
  });

  return (
    <div className="tl">
      <button type="button" className={`tl-start${sel === "start" ? " on" : ""}`} aria-pressed={sel === "start"} onClick={() => onSelect("start")}>Start</button>
      <div className={`tl-area${hold ? " holding" : ""}`} ref={area}>
        <div className="tl-ruler" aria-hidden="true">
          {ticks.map((s) => <span key={s} className={s / span > 0.93 ? "end" : undefined} style={{ left: pct(s) }}>{s < 60 ? `${s} s` : clock(s).replace(".0", "")}</span>)}
        </div>
        <input type="range" className="tl-scrub" style={{ width: pct(total) }} min={0} max={Math.max(total, 0.001)} step={0.01} value={Math.min(t, total)} disabled={!total}
          aria-label="Playhead" aria-valuetext={`${fmt(t, 1)} of ${fmt(total, 1)} seconds`} onChange={(e) => onSeek(+e.target.value)} />
        <Blocks scenes={ready.scenes} span={span} sel={sel} limit={limit} sliding={sliding} act={act} />
        <RateGraph ready={ready} span={span} limit={limit} />
        <span className="tl-head" style={{ left: pct(Math.min(t, total)) }} aria-hidden="true" />
      </div>
    </div>
  );
}
