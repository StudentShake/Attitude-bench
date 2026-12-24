import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Stage from "./Stage.jsx";
import NumField from "./NumField.jsx";
import Timeline from "./Timeline.jsx";
import ViewMenu from "./ViewMenu.jsx";
import { Cell } from "./Instrument.jsx";
import { Play, Pause, Undo, Redo, LinkIcon, Plus, Trash, Repeat, First } from "./Icons.jsx";
import { dcmToQuat } from "../lib/attitude.js";
import { quatToQ, QToEA, EAToQ, QToSAR, SARToQuat, toCourseQuat, fromCourseQuat } from "../lib/course.js";
import { applyDrag, turnBody } from "../lib/quatOps.js";
import { sayAttitude, VIEW_DEFAULT } from "../lib/describe.js";
import { fmt, deg, clock, GREEK } from "../lib/format.js";
import { reduceMotion, useHistory, useMedia, usePref, useSettled, useShortcuts, useTicker, useTitle } from "../lib/hooks.js";
import { useTheme } from "../lib/theme.js";
import { EXAMPLES, examplePlan } from "../lib/examples.js";
import {
  MAX_SCENES, SECONDS, prepare, stateAt, shortestSeconds, makeScene, patchScene, moveScene, removeScene, toFile, fromFile, toLink, fromLink,
} from "../lib/scenes.js";

/* ============================================================================
   SCENES
   A plan is one start attitude and up to eight scenes. Pick a scene and turn
   the spacecraft to set where that scene ends. The picture, the read-outs and
   the rate graph all come from stateAt(plan, t).
   ========================================================================== */

const KEY = "attitude-bench:plan";
const SEQ = [3, 2, 1];
const SPEEDS = [0.5, 1, 2, 4];

function firstPlan() {
  try {
    const linked = fromLink(new URLSearchParams(window.location.search).get("s") || "");
    if (linked) return linked;
    const saved = localStorage.getItem(KEY);
    if (saved) return fromFile(JSON.parse(saved));
  } catch { /* a broken link or saved plan falls through to an example */ }
  return examplePlan("imaging");
}

export default function SceneEditor() {
  useTitle("Scenes");
  const T = useTheme();
  const phone = useMedia("(max-width: 900px)");
  const { now: plan, set, preview, commit, undo, redo, canUndo, canRedo } = useHistory(firstPlan);
  const ready = useMemo(() => prepare(plan), [plan]);
  const [t, setShownT] = useState(0);
  // the clock itself lives in a ref: a slow device can run two frames before React redraws once
  const clockNow = useRef(0);
  const setT = useCallback((v) => { clockNow.current = v; setShownT(v); }, []);
  const [on, setOn] = useState(false);
  const [loop, setLoop] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [picked, setPicked] = useState("start");
  const [view, setView] = usePref("view", VIEW_DEFAULT);
  const [axis, setAxis] = useState(2);
  const [note, setNote] = useState(null); // { text, undo }
  const file = useRef(null);

  const limit = ready.maxRate || 0;
  const now = useMemo(() => stateAt(ready, t), [ready, t]);
  // the panel always shows the scene under the playhead; right between two, the one you picked
  const chosen = ready.scenes.find((s) => s.id === picked);
  const scene = picked === "start" && t === 0 ? null : chosen && t >= chosen.t0 && t <= chosen.t1 + 1e-9 ? chosen : ready.scenes[now.index] || null;
  const sel = scene ? scene.id : "start";
  const shownRef = useRef(now.quat);
  useEffect(() => { shownRef.current = now.quat; }, [now]);

  /* ---------- playback ---------- */

  useTicker(on, (dt) => {
    let n = clockNow.current + dt * speed;
    if (n >= ready.total) { if (loop && ready.total) n %= ready.total; else { n = ready.total; setOn(false); } }
    setT(n);
  });
  const playing = on ? ready.scenes[now.index] : null;
  const rest = !on && (now.settled || now.x === 0); // paused exactly where one scene ends and the next begins
  const toggle = () => { if (!ready.total) return; if (!on && t >= ready.total - 1e-6) setT(0); setOn((v) => !v); };
  const seek = useCallback((v) => { setOn(false); setT(Math.max(0, Math.min(ready.total, v))); }, [ready.total, setT]);

  /* ---------- editing ---------- */

  const say = useCallback((text, withUndo = false) => setNote({ text, undo: withUndo, id: Math.random() }), []);
  useEffect(() => {
    if (!note) return undefined;
    const id = setTimeout(() => setNote(null), note.undo ? 7000 : 3000);
    return () => clearTimeout(id);
  }, [note]);

  const pick = (id) => {
    setOn(false);
    setPicked(id);
    const s = ready.scenes.find((x) => x.id === id);
    setT(s ? s.t1 : 0);
  };
  /** Put an attitude into whatever is selected: the start, or the end of a scene. */
  const place = useCallback((q, record) => {
    const f = (p) => (sel === "start" ? { ...p, start: q } : patchScene(p, sel, { to: q }));
    record(f);
    setOn(false);
    setPicked(sel);
    setT(scene ? scene.t1 : 0);
  }, [sel, scene, setT]);
  const target = scene ? scene.to : ready.start;
  const onDrag = useCallback((dq) => { const n = applyDrag(on ? shownRef.current : target, dq); place(n, preview); }, [place, preview, target, on]);
  const onTurn = useCallback((i, deg) => { setAxis(i); place(turnBody(on ? shownRef.current : target, i, deg), preview); }, [place, preview, target, on]);

  const patch = (p) => set((x) => patchScene(x, sel, p));
  // a block eases to a new length, so you can see the rate curve drop with it. It undoes in one step.
  const morph = useRef(null); // { id, t0, from, to, x }
  const [easing, setEasing] = useState(false);
  const setMorph = (m) => { morph.current = m; setEasing(!!m); };
  useTicker(easing, (dt) => {
    const m = morph.current;
    if (!m) return;
    m.x = Math.min(1, m.x + dt / 0.36);
    const seconds = m.x < 1 ? m.from + (m.to - m.from) * (1 - (1 - m.x) ** 3) : m.to;
    preview((p) => patchScene(p, m.id, { seconds }));
    setT(m.t0 + seconds);
    if (m.x >= 1) { commit(); setMorph(null); }
  });
  const resize = (seconds) => {
    if (reduceMotion()) { patch({ seconds }); setT(scene.t0 + seconds); } else setMorph({ id: sel, t0: scene.t0, from: scene.seconds, to: seconds, x: 0 });
  };
  const add = () => {
    if (plan.scenes.length >= MAX_SCENES) { say(`A plan holds up to ${MAX_SCENES} scenes.`); return; }
    const i = scene ? scene.index : -1;
    const t0 = scene ? scene.t1 : 0, still = reduceMotion();
    const s = makeScene(turnBody(target, 2, 45), { name: "", seconds: still ? 10 : SECONDS.min });
    (still ? set : preview)((x) => ({ ...x, scenes: [...x.scenes.slice(0, i + 1), s, ...x.scenes.slice(i + 1)] }));
    setOn(false);
    setPicked(s.id);
    setT(t0 + s.seconds);
    if (!still) setMorph({ id: s.id, t0, from: s.seconds, to: 10, x: 0 });
  };
  const remove = (id) => {
    const s = ready.scenes.find((x) => x.id === id);
    set((x) => removeScene(x, id));
    seek(s.t0);
    setPicked(ready.scenes[s.index + 1]?.id || ready.scenes[s.index - 1]?.id || "start");
    say(`Deleted ${s.name || `scene ${s.index + 1}`}.`, true);
  };
  const move = (id, by) => {
    const n = moveScene(plan, id, by);
    if (n === plan) return;
    set(n);
    setPicked(id);
    setT(prepare(n).scenes.find((s) => s.id === id).t1);
  };
  const open = (p, text) => { set(p); setPicked("start"); setOn(false); setT(0); say(text, true); };
  const step = (f) => { setOn(false); setMorph(null); f(); };

  useShortcuts({
    " ": toggle, k: toggle, j: () => seek(t - 1), l: () => seek(t + 1), ",": () => seek(t - 1 / 30), ".": () => seek(t + 1 / 30),
    home: () => seek(0), end: () => seek(ready.total), n: add,
    "mod+z": () => step(undo), "mod+shift+z": () => step(redo), "mod+y": () => step(redo),
  });

  /* ---------- keeping and sharing ---------- */

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(toFile(ready))); } catch { /* storage is off: use Save instead */ } }, [ready]);
  const save = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(toFile(ready), null, 2)], { type: "application/json" }));
    a.download = `${ready.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "plan"}.scene.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    say(`Saved ${a.download}`);
  };
  const load = async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try { open(fromFile(JSON.parse(await f.text())), `Opened ${f.name}.`); } catch (err) {
      say(err instanceof SyntaxError ? "That file isn't a scene file. Scene files end in .scene.json." : err.message);
    }
  };
  const share = async () => {
    const url = `${window.location.origin}/scenes?s=${toLink(ready)}`;
    try { await navigator.clipboard.writeText(url); say("Link copied. It holds the whole plan."); } catch { window.prompt("Copy this link:", url); }
  };

  /* ---------- drawing ---------- */

  const spin = useMemo(() => {
    if (!now.spin || rest) return null;
    const i = now.spin.axisIndex;
    return i === null
      ? { ...now.spin, color: T.rep.sar, label: { letter: "û", sub: "" } }
      : { ...now.spin, color: T.axis[i], label: { letter: "xyz"[i], sub: "B" } };
  }, [now, T, rest]);
  const over = scene && limit > 0 && scene.peak > limit + 1e-6;
  const needs = over ? Math.ceil(shortestSeconds(scene, limit) * 10) / 10 : 0;
  const spoken = useSettled(on ? "" : sayAttitude(now.quat));
  const label = playing ? playing.name || `Scene ${playing.index + 1}` : null;

  return (
    <div className="bench scenes">
      <a className="skip" href="#panel">Skip to the scene settings</a>
      <div className="bench-main">
        <div className="bench-stage">
          <Stage name={scene ? `Where scene ${scene.index + 1} ends` : "Start attitude"} quat={now.quat} onDrag={onDrag} onTurn={onTurn} onTurnEnd={commit} activeAxis={axis} onAxis={setAxis}
            rings={view.rings && rest} showInertial={view.inertial} showBody={view.body} craft={view.craft} spin={spin} pinned={phone}>
            <div className="stage-tools">
              <span className="tool-pair">
                <button type="button" className="tool" onClick={() => step(undo)} disabled={!canUndo} aria-label="Undo" title="Undo (Ctrl+Z)"><Undo size={17} /></button>
                <button type="button" className="tool" onClick={() => step(redo)} disabled={!canRedo} aria-label="Redo" title="Redo (Ctrl+Shift+Z)"><Redo size={17} /></button>
              </span>
            </div>
            <div className="stage-tools right"><ViewMenu value={view} onChange={setView} only={["body", "inertial", "rings"]} /></div>
            {(label || !rest) && (
              <div className="stage-cap" style={{ "--c": spin ? spin.color : "var(--edge)" }}>
                {label || ready.scenes[now.index].name || `Scene ${now.index + 1}`}
                <span className="cap-num">{now.leg ? `${fmt(Math.abs(now.leg.done), 1)}° at ${fmt(now.rate, 1)}°/s` : "holding"}</span>
              </div>
            )}
            {rest && !note && (
              <div className="stage-tip">{phone ? <>Turn it to set where {scene ? <b>scene {scene.index + 1}</b> : "the plan"} {scene ? "ends" : "starts"}</>
                : scene ? <>Turn the spacecraft to set where <b>{scene.name || `scene ${scene.index + 1}`}</b> ends.</> : <>Turn the spacecraft to set where the plan starts.</>}</div>
            )}
            <div className="stage-note" role="status">
              {note && <span>{note.text}{note.undo && <button type="button" className="link-btn" onClick={() => { step(undo); setNote(null); }}>Undo</button>}</span>}
            </div>
          </Stage>
        </div>

        <div className="deck">
          <div className="deck-bar" role="group" aria-label="Playback">
            <button type="button" className="ghost-btn" onClick={() => seek(0)} aria-label="Back to the start" title="Home"><First size={18} /></button>
            <button type="button" className="play" onClick={toggle} disabled={!ready.total} aria-label={on ? "Pause" : "Play"} title="Space">{on ? <Pause size={19} /> : <Play size={19} />}</button>
            <button type="button" className="ghost-btn" aria-pressed={loop} onClick={() => setLoop((v) => !v)} aria-label="Loop"><Repeat size={18} /></button>
            <span className="deck-time num">{clock(t)} <span className="dim">/ {clock(ready.total)}</span></span>
            <label className="speed"><span className="sr-only">Speed</span>
              <select value={speed} onChange={(e) => setSpeed(+e.target.value)}>{SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}</select>
            </label>
            <Limit className="deck-limit" value={limit} onChange={(v) => set((x) => ({ ...x, maxRate: v }))} />
            <button type="button" className="btn sm deck-add" onClick={add} aria-label="Add a scene"><Plus size={16} /> <span>Add a scene</span></button>
          </div>
          <Timeline ready={ready} t={t} onSeek={seek} sel={sel} onSelect={pick} limit={limit} ticks={phone ? 5 : 9} onMove={move} onRemove={remove}
            onSeconds={(s, v) => { preview((x) => patchScene(x, s.id, { seconds: v })); setT(s.t0 + v); }} onSecondsEnd={commit} />
        </div>
      </div>

      <div className="bench-panel" id="panel" tabIndex={-1}>
        <header className="panel-head">
          <h1 className="sr-only">Scenes</h1>
          <input className="plan-name" value={ready.name} maxLength={60} aria-label="Plan name" onChange={(e) => preview((x) => ({ ...x, name: e.target.value }))} onBlur={commit} />
        </header>
        <div className="plan-bar">
          <select className="ins-select" aria-label="Open an example" value="" onChange={(e) => { if (e.target.value) open(examplePlan(e.target.value), EXAMPLES.find((x) => x.key === e.target.value).about); }}>
            <option value="">Examples</option>
            {EXAMPLES.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
          </select>
          <button type="button" className="btn sm" onClick={() => file.current.click()}>Open</button>
          <button type="button" className="btn sm" onClick={save}>Save</button>
          <button type="button" className="btn sm" onClick={share}><LinkIcon size={16} /> Copy link</button>
          <input ref={file} type="file" accept=".json,application/json" hidden onChange={load} />
        </div>

        {scene ? (
          <section className="insp" aria-label={`Scene ${scene.index + 1} settings`}>
            <div className="insp-head">
              <span className="insp-n">{scene.index + 1}</span>
              <input className="insp-name" value={scene.name} maxLength={40} placeholder={`Scene ${scene.index + 1}`} aria-label="Scene name"
                onChange={(e) => preview((x) => patchScene(x, sel, { name: e.target.value }))} onBlur={commit} />
              <button type="button" className="ghost-btn" onClick={() => move(sel, -1)} disabled={scene.index === 0} aria-label="Move earlier" title="Move earlier (Alt+←)">←</button>
              <button type="button" className="ghost-btn" onClick={() => move(sel, 1)} disabled={scene.index === ready.scenes.length - 1} aria-label="Move later" title="Move later (Alt+→)">→</button>
              <button type="button" className="ghost-btn" onClick={() => remove(sel)} aria-label="Delete this scene"><Trash size={18} /></button>
            </div>
            <AttitudeFields title="Ends at" quat={scene.to} onChange={(q) => place(q, set)} />
            <div className="insp-row">
              <span className="insp-lab" id="path-lab">Path</span>
              <div className="seg" role="group" aria-labelledby="path-lab">
                <button type="button" aria-pressed={scene.path === "single"} onClick={() => patch({ path: "single" })}>One turn</button>
                <button type="button" aria-pressed={scene.path === "sequence"} onClick={() => patch({ path: "sequence" })}>Three turns, 3-2-1</button>
              </div>
            </div>
            <div className="insp-row">
              <span className="insp-lab" id="tim-lab">Timing</span>
              <div className="seg" role="group" aria-labelledby="tim-lab">
                <button type="button" aria-pressed={scene.timing === "smooth"} onClick={() => patch({ timing: "smooth" })}>Smooth</button>
                <button type="button" aria-pressed={scene.timing === "steady"} onClick={() => patch({ timing: "steady" })}>Steady rate</button>
              </div>
            </div>
            <div className="insp-row">
              <span className="insp-lab">Length</span>
              <NumField style={{ width: 96 }} value={fmt(scene.seconds, 1)} suffix="s" step={0.5} label="Length in seconds"
                onCommit={(v) => { const n = Math.max(SECONDS.min, Math.min(SECONDS.max, v)); patch({ seconds: n }); setT(scene.t0 + n); }} />
              <span className="insp-sum">{scene.legs.length ? <>Turns <b>{fmt(scene.angle, 1)}°</b>, peaks at <b>{fmt(scene.peak, 1)}°/s</b></> : "Holds still"}</span>
            </div>
            {over && (
              <div className="warn" role="alert">
                <span className="warn-mark" aria-hidden="true">!</span>
                <span>Peaks at {fmt(scene.peak, 1)}°/s. This plan&apos;s limit is {fmt(limit, 1)}°/s.</span>
                {needs <= SECONDS.max
                  ? <button type="button" className="btn sm" onClick={() => resize(needs)}>Make it {fmt(needs, 1)} s</button>
                  : <span>Split it into two scenes.</span>}
              </div>
            )}
          </section>
        ) : (
          <section className="insp" aria-label="Start settings">
            <div className="insp-head"><span className="insp-n">0</span><h2 className="insp-title">Start</h2></div>
            <AttitudeFields title="Starts at" quat={ready.start} onChange={(q) => place(q, set)} />
          </section>
        )}
        <Limit className="plan-limit" value={limit} onChange={(v) => set((x) => ({ ...x, maxRate: v }))} />

        <Now state={now} T={T} />
        <details className="keys">
          <summary>Keyboard shortcuts</summary>
          <dl>
            {[["Space", "Play or pause"], ["J  L", "Back or forward 1 s"], [",  .", "One frame"], ["N", "Add a scene"], ["Alt ←  →", "Move the scene you're on"], ["Delete", "Delete the scene you're on"], ["Ctrl Z", "Undo"]].map(([k, d]) => (
              <div key={k}><dt>{k.split("  ").map((x) => <kbd key={x}>{x}</kbd>)}</dt><dd>{d}</dd></div>
            ))}
          </dl>
        </details>
        <p className="sr-only" role="status">{spoken}</p>
      </div>
    </div>
  );
}

/** The fastest this spacecraft can turn. Beside the graph on a wide screen, in the panel on a phone. */
function Limit({ value, onChange, className }) {
  return (
    <span className={`limit ${className}`}>
      <span>Rate limit</span>
      <NumField style={{ width: 92 }} value={value ? fmt(value, 1) : "none"} suffix={value ? "°/s" : ""} label="Rate limit in degrees per second. 0 means no limit." onCommit={(v) => onChange(v > 0 ? v : null)} />
    </span>
  );
}

/** Type an attitude in whichever form you have it. */
function AttitudeFields({ title, quat, onChange }) {
  const T = useTheme();
  const [form, setForm] = usePref("form", "euler");
  const Q = useMemo(() => quatToQ(quat), [quat]);
  const [draft, setDraft] = useState(null);
  const send = (values, q) => { onChange(q); setDraft({ values, form, key: q }); };
  const mine = draft && draft.form === form && same(draft.key, quat) ? draft.values : null;
  const ea = QToEA(Q, SEQ), sar = QToSAR(Q);
  const list = form === "euler" ? [ea.alpha, ea.beta, ea.gamma] : form === "sar" ? mine || [...(sar.u || [0, 0, 1]), sar.theta] : mine || toCourseQuat(quat);
  const edit = (i, v) => {
    const n = list.slice();
    n[i] = v;
    if (form === "euler") onChange(dcmToQuat(EAToQ(n[0], n[1], n[2], SEQ)));
    else if (Math.hypot(...(form === "sar" ? n.slice(0, 3) : n)) > 1e-9) send(n, form === "sar" ? fromCourseQuat(SARToQuat(n.slice(0, 3), n[3])) : fromCourseQuat(n));
  };
  const meta = {
    euler: [0, 1, 2].map((k) => [<span key="g" className="m">{GREEK[k]}</span>, T.axis[2 - k], "°", 2, `${GREEK[k]} in degrees`]),
    sar: [..."xyz"].map((c, i) => [<span key="u"><span className="m">u</span><sub>{c}</sub></span>, T.axis[i], "", 4, `u ${c}`]).concat([[<span key="t" className="m">θ</span>, T.rep.sar, "°", 2, "theta in degrees"]]),
    quat: [0, 1, 2, 3].map((i) => [<span key="q"><span className="m">q</span><sub>{i + 1}</sub></span>, i < 3 ? T.axis[i] : T.rep.quat, "", 4, `q${i + 1}`]),
  }[form];
  return (
    <div className="insp-att">
      <div className="insp-row">
        <span className="insp-lab">{title}</span>
        <div className="seg" role="group" aria-label="Type it as">
          {[["euler", "3-2-1 angles", T.rep.euler], ["sar", "Axis and angle", T.rep.sar], ["quat", "Quaternion", T.rep.quat]].map(([k, l, c]) => (
            <button key={k} type="button" aria-pressed={form === k} style={{ "--c": c }} onClick={() => setForm(k)}>{l}</button>
          ))}
        </div>
      </div>
      <div className={`cells ${form === "euler" ? "three" : "four"} ins-like`}>
        {meta.map(([lab, color, suffix, digits, aria], i) => (
          <Cell key={`${form}${i}`} color={color} label={lab}>
            <NumField value={form === "euler" ? deg(list[i]) : fmt(list[i], digits)} color={color} suffix={suffix} step={suffix ? 1 : undefined} label={aria} onCommit={(v) => edit(i, v)} />
          </Cell>
        ))}
      </div>
    </div>
  );
}
const same = (a, b) => Math.abs(Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]) / Math.hypot(...a) - 1) < 1e-9;

/** The attitude at the playhead, all four ways, plus how fast it's turning. */
function Now({ state, T }) {
  const ea = QToEA(state.Q, SEQ), sar = QToSAR(state.Q), q = toCourseQuat(state.quat);
  const tint = (i) => ({ color: `color-mix(in srgb, ${T.axis[i]} 72%, var(--text))` });
  return (
    <section className="now" aria-label="At the playhead">
      <h2>At the playhead</h2>
      <dl>
        <div style={{ "--c": T.rep.dcm }}><dt>[Q]</dt><dd className="now-q">{state.Q.map((r, i) => r.map((v, j) => <span key={`${i}${j}`} style={tint(i)}>{fmt(v, 3)}</span>))}</dd></div>
        <div style={{ "--c": T.rep.euler }}><dt>α β γ</dt><dd>{[ea.alpha, ea.beta, ea.gamma].map((v, i) => <span key={i} style={tint(2 - i)}>{deg(v, 1)}°</span>)}</dd></div>
        <div style={{ "--c": T.rep.sar }}><dt>û, θ</dt><dd>{(sar.u || [0, 0, 0]).map((v, i) => <span key={i} style={tint(i)}>{fmt(v, 3)}</span>)}<span>{fmt(sar.theta, 1)}°</span></dd></div>
        <div style={{ "--c": T.rep.quat }}><dt>q</dt><dd>{q.map((v, i) => <span key={i} style={i < 3 ? tint(i) : undefined}>{fmt(v, 3)}</span>)}</dd></div>
        <div style={{ "--c": "var(--edge)" }}><dt>ω</dt><dd>{state.omega.map((v, i) => <span key={i} style={tint(i)}>{fmt(v, 2)}</span>)}<span className="now-unit">°/s<i>, body axes</i></span></dd></div>
      </dl>
    </section>
  );
}
