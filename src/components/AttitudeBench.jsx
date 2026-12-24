import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Stage from "./Stage.jsx";
import NumField from "./NumField.jsx";
import ViewMenu from "./ViewMenu.jsx";
import { Instrument, Cell, StepAxis } from "./Instrument.jsx";
import { Align, Dice, Play, Pause, Undo, Redo, LinkIcon } from "./Icons.jsx";
import { SEQUENCES, isProper, canonicalQuat, normalizeQuat, orthonormalize, dcmToQuat, orthogonalityError } from "../lib/attitude.js";
import { quatToQ, QToEA, EAToQ, QToSAR, SARToQuat, toCourseQuat, fromCourseQuat, SEQ_NICKNAME, seqName } from "../lib/course.js";
import { eulerFrame, sarFrame, slerp, easeInOut } from "../lib/director.js";
import { applyDrag, turnBody } from "../lib/quatOps.js";
import { sayAttitude, VIEW_DEFAULT } from "../lib/describe.js";
import { fmt, deg, GREEK } from "../lib/format.js";
import { reduceMotion, useHistory, useMedia, usePref, useSettled, useShortcuts, useTicker, useTitle } from "../lib/hooks.js";
import { useTheme, stepColor } from "../lib/theme.js";

/* ============================================================================
   PLAYGROUND
   One attitude, held as a library quaternion. Every read-out is derived from
   it through course.js, and every read-out can set it.
   ========================================================================== */

const SEQ_321 = 5; // index of [3, 2, 1] in SEQUENCES
// What you see first: α 30°, β 20°, γ 10° in a 3-2-1 sequence.
const START = canonicalQuat(dcmToQuat(EAToQ(30, 20, 10, [3, 2, 1])));
const IDENTITY = [1, 0, 0, 0];
const SHOWN = { dcm: false, euler: false, sar: false, quat: false };
const QUIZ = { dcm: true, euler: false, sar: true, quat: true };
const SPEEDS = [0.5, 1, 2];
const SECONDS_PER_TURN = { euler: 1.8, sar: 2.6 };

/* ---------- the address bar holds the attitude, so a link reproduces it ---------- */

function readURL() {
  try {
    const p = new URLSearchParams(window.location.search);
    const out = {};
    const c = (p.get("q") || "").split(",").map(Number);
    if (c.length === 4 && c.every(isFinite) && Math.hypot(...c) > 1e-6) out.quat = canonicalQuat(normalizeQuat(fromCourseQuat(c)));
    const i = SEQUENCES.findIndex((x) => x.join("") === p.get("seq"));
    if (i >= 0) out.seqIdx = i;
    return out;
  } catch {
    return {};
  }
}

/** Whole-degree 3-2-1 angles, clear of the singularity, for working by hand. */
function quizQuat() {
  const pick = (lo, hi) => lo + 5 * Math.floor(Math.random() * ((hi - lo) / 5 + 1));
  return canonicalQuat(dcmToQuat(EAToQ(pick(10, 170), pick(10, 60) * (Math.random() < 0.5 ? -1 : 1), pick(10, 170), [3, 2, 1])));
}

export default function AttitudeBench() {
  useTitle("Playground");
  const T = useTheme();
  const phone = useMedia("(max-width: 900px)");
  const [init] = useState(readURL);
  const { now: quat, set, preview, commit, undo, redo, canUndo, canRedo } = useHistory(init.quat || START);
  const [seqIdx, setSeqIdx] = useState(init.seqIdx ?? SEQ_321);
  const [view, setView] = usePref("view", VIEW_DEFAULT);
  const [row, setRow] = useState(null); // which row of [Q] is drawn on the spacecraft
  const [axis, setAxis] = useState(2); // which body axis the arrow keys turn about
  const [hidden, setHidden] = useState(SHOWN);
  const [quiz, setQuiz] = useState(false);
  const [minus, setMinus] = useState(false);
  const [copied, setCopied] = useState(false);
  const [moved, setMoved] = useState(false);
  const seq = SEQUENCES[seqIdx];

  /* ---------- playing an attitude back as turns ---------- */

  const [route, setRoute] = useState("euler");
  const [speed, setSpeed] = useState(1);
  const [play, setPlay] = useState(null); // null when nothing plays, else { t, on, stop }
  const [glide, setGlide] = useState(null); // { from, to, x } for Align and Random
  const tMax = route === "euler" ? 3 : 1;

  const Qset = useMemo(() => quatToQ(quat), [quat]);
  const eaSet = useMemo(() => QToEA(Qset, seq), [Qset, seq]);
  const sarSet = useMemo(() => QToSAR(Qset), [Qset]);

  const frame = useMemo(() => {
    if (glide) return { quat: slerp(glide.from, glide.to, easeInOut(glide.x)) };
    if (!play || play.t >= tMax) return null;
    if (route === "euler") return eulerFrame(seq, [eaSet.alpha, eaSet.beta, eaSet.gamma], play.t);
    return sarSet.u ? sarFrame(sarSet.u, sarSet.theta, play.t) : null;
  }, [glide, play, route, tMax, seq, eaSet, sarSet]);
  const shown = frame ? frame.quat : quat;
  const shownRef = useRef(shown);
  useEffect(() => { shownRef.current = shown; }, [shown]);

  useTicker(!!glide || !!(play && play.on), (dt) => {
    setGlide((g) => (g && g.x + dt / 0.7 < 1 ? { ...g, x: g.x + dt / 0.7 } : null));
    if (glide) return;
    setPlay((p) => {
      if (!p || !p.on) return p;
      const stop = p.stop ?? tMax, t = Math.min(stop, p.t + (dt * speed) / SECONDS_PER_TURN[route]);
      return t >= tMax ? null : { ...p, t, on: t < stop, stop: t < stop ? p.stop : null };
    });
  });

  const canPlay = !!sarSet.u;
  const toggle = () => {
    if (!canPlay) return;
    setGlide(null);
    if (reduceMotion()) { setPlay((p) => (p ? null : { t: route === "euler" ? 1 : 0.5, on: false })); return; }
    setPlay((p) => (p ? { ...p, on: !p.on, stop: null } : { t: 0, on: true, stop: null }));
  };
  const playStep = (k) => setPlay(reduceMotion() ? { t: k + 0.999, on: false } : { t: k, on: true, stop: k + 1 });
  const scrub = (t) => { setGlide(null); setPlay(t >= tMax ? null : { t, on: false, stop: null }); };

  /* ---------- changing the attitude ---------- */

  const still = useCallback(() => { setPlay(null); setGlide(null); }, []);
  const setQuat = useCallback((q) => {
    const n = canonicalQuat(normalizeQuat(q));
    still();
    set(n);
    return n;
  }, [set, still]);
  const glideTo = useCallback((to) => {
    const from = shownRef.current, target = canonicalQuat(normalizeQuat(to));
    setPlay(null);
    set(target);
    setGlide(reduceMotion() ? null : { from, to: target, x: 0 });
  }, [set]);

  /** The attitude on screen becomes the one being edited, even halfway through a replay. */
  const grab = useCallback(() => {
    const from = shownRef.current;
    still();
    setMoved(true);
    return from;
  }, [still]);
  const onDrag = useCallback((dq) => { const from = grab(); const n = applyDrag(from, dq); shownRef.current = n; preview(n); }, [grab, preview]);
  const [turning, setTurning] = useState(null); // { axis, sum } while a ring is being dragged
  const onTurn = useCallback((i, by) => {
    const n = turnBody(grab(), i, by);
    shownRef.current = n;
    preview(n);
    setAxis(i);
    setTurning((s) => ({ axis: i, sum: s && s.axis === i && s.live ? s.sum + by : by, live: true }));
  }, [grab, preview]);
  const onTurnEnd = useCallback(() => { commit(); setTurning((s) => (s ? { ...s, live: false } : s)); }, [commit]);
  useEffect(() => {
    if (!turning || turning.live) return undefined;
    const id = setTimeout(() => setTurning(null), 1600);
    return () => clearTimeout(id);
  }, [turning]);

  const randomize = () => {
    // uniform over all attitudes: a Gaussian 4-vector, normalised
    const g = () => { let s = 0; for (let i = 0; i < 6; i++) s += Math.random(); return s - 3; };
    glideTo([g(), g(), g(), g()]);
  };
  const step = (f) => { still(); setTurning(null); f(); };
  useShortcuts({ " ": toggle, "mod+z": () => step(undo), "mod+shift+z": () => step(redo), "mod+y": () => step(redo) });

  const startQuiz = () => { setQuiz(true); setSeqIdx(SEQ_321); setHidden(QUIZ); setMinus(false); setRow(null); still(); set(quizQuat()); };
  const endQuiz = () => { setQuiz(false); setHidden(SHOWN); };

  /* Typing keeps what you typed on screen (a draft) until the attitude changes
     some other way. Without this, entering q₁…q₄ one at a time would
     renormalise after every box and fight you. */
  const [draft, setDraft] = useState(null);
  const commitDraft = (kind, values, toQuat) => setDraft({ kind, values, forQuat: setQuat(toQuat(values)) });
  const draftFor = (kind) => (draft && draft.kind === kind && draft.forQuat === quat && !frame ? draft.values : null);

  /* ---------- the numbers, in course notation ---------- */

  const Q = useMemo(() => quatToQ(shown), [shown]);
  const ea = useMemo(() => QToEA(Q, seq), [Q, seq]);
  const sar = useMemo(() => QToSAR(Q), [Q]);
  const qc = useMemo(() => toCourseQuat(shown).map((v) => (minus ? -v : v)), [shown, minus]);
  const angles = [ea.alpha, ea.beta, ea.gamma];
  const dcmDraft = draftFor("dcm"), sarDraft = draftFor("sar"), quatDraft = draftFor("quat");
  const [u, theta] = sarDraft || [sar.u, sar.theta];
  const resetKey = quat.join(",");

  useEffect(() => {
    if (frame) return undefined;
    const id = setTimeout(() => {
      try {
        const c = toCourseQuat(quat).map((v) => v.toFixed(6)).join(",");
        window.history.replaceState(window.history.state, "", `${window.location.pathname}?q=${c}${seqIdx !== SEQ_321 ? `&seq=${seq.join("")}` : ""}`);
      } catch { /* a sandboxed frame has no address bar */ }
    }, 300);
    return () => clearTimeout(id);
  }, [quat, seqIdx, seq, frame]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch { window.prompt("Copy this link:", window.location.href); }
  };

  /* ---------- what the 3D view shows ---------- */

  const live = play && frame ? frame : null;
  const spin = useMemo(() => {
    if (!live || !live.spin) return null;
    if (route === "sar") return { ...live.spin, color: T.rep.sar, label: { letter: "û", sub: "" } };
    return { ...live.spin, color: stepColor(T, seq, live.step) };
  }, [live, route, seq, T]);
  const sarLine = useMemo(() => (view.sar && !hidden.sar && !live && sar.u ? { axis: sar.u, angle: (sar.theta * Math.PI) / 180 } : null), [view.sar, hidden.sar, live, sar]);
  const shadows = useMemo(() => (row === null || live ? undefined : [{ vec: Q[row], frame: "inertial" }]), [row, Q, live]);
  const showRow = (i) => { setRow((r) => (r === i ? null : i)); if (view.craft === "solid") setView({ ...view, craft: "ghost" }); };

  let caption = null, capColor = T.rep[route];
  if (turning) {
    capColor = T.axis[turning.axis];
    caption = <>{fmt(turning.sum, 1)}° about <span className="m">{"xyz"[turning.axis]}</span><sub>B</sub></>;
  } else if (live && route === "euler") {
    capColor = stepColor(T, seq, live.step);
    caption = <>Turn {live.step + 1} of 3: <span className="m">{GREEK[live.step]}</span> = {fmt(live.part[live.step], 1)}° about <StepAxis seq={seq} k={live.step} /></>;
  } else if (live) {
    caption = <>One turn about <span className="m">û</span>: <span className="m">θ</span> = {fmt(live.theta, 1)}°</>;
  }
  const spoken = useSettled(sayAttitude(shown));
  const at = play ? play.t : tMax;

  return (
    <div className="bench">
      <a className="skip" href="#panel">Skip to the numbers</a>
      <div className="bench-main">
        <div className="bench-stage">
          <Stage name="Spacecraft attitude" quiet={quiz} quat={shown} onDrag={onDrag} onTurn={onTurn} onTurnEnd={onTurnEnd} activeAxis={axis} onAxis={setAxis}
            rings={view.rings && !live} activeRing={turning && turning.live ? turning.axis : null}
            showInertial={view.inertial} showBody={view.body} craft={view.craft} highlight={row} sar={sarLine}
            ghosts={live ? live.ghosts : undefined} spin={spin} projections={shadows} pinned={phone}>
            <div className="stage-tools">
              <button type="button" className="tool" onClick={() => glideTo(IDENTITY)} title="Line the body axes up with the inertial axes"><Align size={17} /> <span>Align</span></button>
              <button type="button" className="tool" onClick={randomize} title="Go to a random attitude"><Dice size={17} /> <span>Random</span></button>
              <span className="tool-pair">
                <button type="button" className="tool" onClick={() => step(undo)} disabled={!canUndo} aria-label="Undo" title="Undo (Ctrl+Z)"><Undo size={17} /></button>
                <button type="button" className="tool" onClick={() => step(redo)} disabled={!canRedo} aria-label="Redo" title="Redo (Ctrl+Shift+Z)"><Redo size={17} /></button>
              </span>
            </div>
            <div className="stage-tools right"><ViewMenu value={view} onChange={setView} /></div>
            {caption && <div className="stage-cap" style={{ "--c": capColor }}>{caption}</div>}
            {!moved && !caption && <div className="stage-tip">{phone ? "Drag it, or drag a ring for one axis" : "Drag the spacecraft to turn it, or drag a ring to turn about one axis."}</div>}
          </Stage>
        </div>

        <div className="transport" role="group" aria-label="Replay this attitude as turns">
          <button type="button" className="play" onClick={toggle} disabled={!canPlay} aria-label={play && play.on ? "Pause" : "Play"} title="Space">
            {play && play.on ? <Pause size={20} /> : <Play size={20} />}
          </button>
          <div className="seg route" role="group" aria-label="How to get there">
            <button type="button" aria-pressed={route === "euler"} style={{ "--c": T.rep.euler }} onClick={() => { still(); setRoute("euler"); }}>Three turns</button>
            <button type="button" aria-pressed={route === "sar"} style={{ "--c": T.rep.sar }} onClick={() => { still(); setRoute("sar"); }}>One turn</button>
          </div>
          <div className="track">
            <div className="track-segs">
              {route === "euler" ? [0, 1, 2].map((k) => (
                <button key={k} type="button" className={`track-seg${live && live.step === k ? " on" : ""}`} disabled={!canPlay} style={{ "--c": stepColor(T, seq, k) }}
                  onClick={() => playStep(k)} title={`Play only the ${GREEK[k]} turn`}>
                  <span className="m">{GREEK[k]}</span> <span className="num">{hidden.euler ? "?" : `${deg([eaSet.alpha, eaSet.beta, eaSet.gamma][k], 0)}°`}</span>{" "}
                  <span className="track-about">about <StepAxis seq={seq} k={k} /></span>
                </button>
              )) : (
                <button type="button" className={`track-seg${live ? " on" : ""}`} disabled={!canPlay} style={{ "--c": T.rep.sar }} onClick={() => playStep(0)}>
                  <span className="m">θ</span> <span className="num">{hidden.sar ? "?" : `${fmt(sarSet.theta, 0)}°`}</span> <span className="track-about">about <span className="m">û</span></span>
                </button>
              )}
            </div>
            <input type="range" className="track-range" min={0} max={tMax} step={0.001} value={at} disabled={!canPlay} aria-label="Position in the replay"
              aria-valuetext={at >= tMax ? "Finished" : route === "euler" ? `Turn ${Math.floor(at) + 1}, ${Math.round((at % 1) * 100)} percent` : `${Math.round(at * 100)} percent`}
              onChange={(e) => scrub(+e.target.value)} />
          </div>
          <label className="speed"><span className="sr-only">Speed</span>
            <select value={speed} onChange={(e) => setSpeed(+e.target.value)}>{SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}</select>
          </label>
        </div>
      </div>

      <div className="bench-panel" id="panel" tabIndex={-1}>
        <header className="panel-head">
          <h1>Playground</h1>
          <button type="button" className="btn sm" onClick={copyLink}><LinkIcon size={16} /> {copied ? "Copied" : "Copy link"}</button>
          <button type="button" className={`btn sm${quiz ? "" : " primary"}`} onClick={quiz ? endQuiz : startQuiz}>{quiz ? "End the quiz" : "Quiz me"}</button>
        </header>
        {quiz && (
          <p className="panel-note">
            Work out [Q], <span className="m">û</span>, <span className="m">θ</span> and <span className="m">q</span> from these angles on paper, then tap a row to check.{" "}
            <button type="button" className="link-btn" onClick={startQuiz}>New angles</button>
          </p>
        )}

        <Instrument rep="dcm" symbol="[Q]" name="Direction cosine matrix" hidden={hidden.dcm} onHide={(h) => setHidden({ ...hidden, dcm: h })} resetKey={resetKey}
          help={<>Maps inertial to body: <span className="m">v</span>|<sub>B</sub> = [Q] <span className="m">v</span>|<sub>I</sub>. Each row is one body axis in inertial coordinates. Tap a row&apos;s name to see where its three numbers sit.</>}>
          <div className="dcm">
            <span />{["X", "Y", "Z"].map((n) => <span key={n} className="dcm-col m">{n}</span>)}
            {[0, 1, 2].map((r) => (
              <DcmRow key={r} r={r} Q={dcmDraft || Q} color={T.axis[r]} on={row === r} onToggle={() => showRow(r)} onCommit={(c, v) => {
                const N = (dcmDraft || Q).map((x) => x.slice());
                N[r][c] = v;
                commitDraft("dcm", N, (M) => dcmToQuat(orthonormalize(M)));
              }} />
            ))}
          </div>
          {dcmDraft && orthogonalityError(dcmDraft) > 1e-3 && <p className="ins-note">That isn&apos;t a rotation matrix yet, so the spacecraft shows the closest one. Keep typing.</p>}
        </Instrument>

        <Instrument rep="euler" symbol="α β γ" name="Euler angles" hidden={hidden.euler} onHide={(h) => setHidden({ ...hidden, euler: h })} resetKey={resetKey}
          help={<>Three turns in order, each about an axis of the frame the turn before left behind. 3-2-1 is [Q] = R<sub>1</sub>(<span className="m">γ</span>) R<sub>2</sub>(<span className="m">β</span>) R<sub>3</sub>(<span className="m">α</span>).</>}
          aside={
            <select className="ins-select" aria-label="Sequence" value={seqIdx} disabled={quiz} onChange={(e) => { still(); setSeqIdx(+e.target.value); }}>
              {SEQUENCES.map((s, i) => <option key={i} value={i}>{seqName(s)}{SEQ_NICKNAME[seqName(s)] ? ` ${SEQ_NICKNAME[seqName(s)]}` : isProper(s) ? " symmetric" : ""}</option>)}
            </select>
          }>
          <div className="cells three">
            {[0, 1, 2].map((k) => (
              <Cell key={k} color={T.axis[seq[k] - 1]} label={<><span className="m">{GREEK[k]}</span> about <StepAxis seq={seq} k={k} /></>}>
                <NumField value={deg(angles[k])} color={T.axis[seq[k] - 1]} suffix="°" step={1} label={`${GREEK[k]} in degrees`} onCommit={(v) => {
                  const a = angles.slice();
                  a[k] = v;
                  setQuat(dcmToQuat(EAToQ(a[0], a[1], a[2], seq)));
                }} />
              </Cell>
            ))}
          </div>
        </Instrument>

        <Instrument rep="sar" symbol="û, θ" name="Single-axis rotation" hidden={hidden.sar} onHide={(h) => setHidden({ ...hidden, sar: h })} resetKey={resetKey}
          help={<>Any attitude is one turn of <span className="m">θ</span> about one axis <span className="m">û</span>, also called the Euler axis. Between 0° and 180°.</>}>
          <div className="cells four">
            {[0, 1, 2].map((i) => (
              <Cell key={i} color={T.axis[i]} label={<><span className="m">u</span><sub>{"xyz"[i]}</sub></>}>
                <NumField value={u ? fmt(u[i], 4) : "0"} color={T.axis[i]} label={`u ${"xyz"[i]}`} onCommit={(v) => {
                  const n = u ? u.slice() : [0, 0, 0];
                  n[i] = v;
                  if (Math.hypot(...n) > 1e-9) commitDraft("sar", [n, theta], ([a, th]) => fromCourseQuat(SARToQuat(a, th)));
                }} />
              </Cell>
            ))}
            <Cell color={T.rep.sar} label={<span className="m">θ</span>}>
              <NumField value={fmt(theta, 2)} color={T.rep.sar} suffix="°" step={1} label="theta in degrees" onCommit={(v) => commitDraft("sar", [u || [0, 0, 1], v], ([a, th]) => fromCourseQuat(SARToQuat(a, th)))} />
            </Cell>
          </div>
          {!sar.u && !sarDraft && <p className="ins-note">The two frames are lined up, so there&apos;s no axis to show.</p>}
          {sarDraft && sarDraft[0] && Math.abs(Math.hypot(...sarDraft[0]) - 1) > 1e-3 && <p className="ins-note">|û| = {fmt(Math.hypot(...sarDraft[0]), 4)}. The spacecraft uses û scaled to length 1.</p>}
        </Instrument>

        <Instrument rep="quat" symbol="q" name="Quaternion" hidden={hidden.quat} onHide={(h) => setHidden({ ...hidden, quat: h })} resetKey={resetKey}
          help={<>Scalar last: <span className="m">q</span> = [ <span className="m">û</span> sin(<span className="m">θ</span>/2) ; cos(<span className="m">θ</span>/2) ]. Flip every sign and the attitude stays the same.</>}
          aside={
            <span className="seg tight" role="group" aria-label="Sign">
              <button type="button" aria-pressed={!minus} onClick={() => setMinus(false)}>+<span className="m">q</span></button>
              <button type="button" aria-pressed={minus} onClick={() => setMinus(true)}>−<span className="m">q</span></button>
            </span>
          }>
          <div className="cells four">
            {[0, 1, 2, 3].map((i) => {
              const v = (quatDraft || qc)[i], color = i < 3 ? T.axis[i] : T.rep.quat;
              return (
                <Cell key={i} color={color} label={<><span className="m">q</span><sub>{i + 1}</sub>{i === 3 && " scalar"}</>}>
                  <NumField value={fmt(v, 4)} color={color} label={`q${i + 1}`} onCommit={(n) => {
                    const c = (quatDraft || qc).slice();
                    c[i] = n;
                    if (Math.hypot(...c) > 1e-9) commitDraft("quat", c, fromCourseQuat);
                  }} />
                </Cell>
              );
            })}
          </div>
          {minus && <p className="ins-note">Every sign flipped and the spacecraft didn&apos;t move. <span className="m">q</span> and −<span className="m">q</span> are the same attitude.</p>}
          {quatDraft && Math.abs(Math.hypot(...quatDraft) - 1) > 1e-3 && <p className="ins-note">|q| = {fmt(Math.hypot(...quatDraft), 4)}. The spacecraft uses q divided by that, so it has length 1.</p>}
        </Instrument>
        <p className="sr-only" role="status">{quiz ? "" : spoken}</p>
      </div>
    </div>
  );
}

function DcmRow({ r, Q, color, on, onToggle, onCommit }) {
  return (
    <>
      <button type="button" className="dcm-row" aria-pressed={on} style={{ "--c": color }} onClick={onToggle} title="Show where these three numbers sit">
        <span className="m">{"xyz"[r]}</span><sub>B</sub>
      </button>
      {[0, 1, 2].map((c) => (
        <NumField key={c} value={fmt(Q[r][c], 4)} color={color} label={`Q${r + 1}${c + 1}`} onCommit={(v) => onCommit(c, v)} />
      ))}
    </>
  );
}
