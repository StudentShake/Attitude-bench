import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Page } from "../components/SiteChrome.jsx";
import Stage from "../components/Stage.jsx";
import { Arrow, Play, Pause } from "../components/Icons.jsx";
import { DcmGlyph, EulerGlyph, SarGlyph, QuatGlyph } from "../components/Glyphs.jsx";
import Wip from "../components/Wip.jsx";
import { useTheme } from "../lib/theme.js";
import { canonicalQuat, dcmToQuat } from "../lib/attitude.js";
import { EAToQ, quatToQ, QToEA, QToSAR, toCourseQuat } from "../lib/course.js";
import { applyDrag, smallTurn } from "../lib/quatOps.js";
import { fmt, deg } from "../lib/format.js";
import { reduceMotion, useTicker, useTitle } from "../lib/hooks.js";
import soonDark from "../assets/next/first-visit-dark.webp";
import soonLight from "../assets/next/first-visit-light.webp";

const REP_GLYPH = { dcm: DcmGlyph, euler: EulerGlyph, sar: SarGlyph, quat: QuatGlyph };
const DRIFT_SECONDS = 20;

/**
 * The spacecraft at the top of the page. It drifts for a while so you can see
 * the numbers follow, then rests. It also rests when it's scrolled off screen,
 * so an open tab doesn't use the processor for nothing. The state lives here,
 * so only this box redraws.
 */
function Hero() {
  const [quat, setQuat] = useState(() => canonicalQuat(dcmToQuat(EAToQ(30, 20, 10, [3, 2, 1]))));
  const [left, setLeft] = useState(() => (reduceMotion() ? 0 : DRIFT_SECONDS));
  const [seen, setSeen] = useState(true);
  const box = useRef(null), clock = useRef(0);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.15 });
    io.observe(box.current);
    return () => io.disconnect();
  }, []);
  const on = left > 0 && seen;
  const owed = useRef(0), slow = useRef(0);
  useTicker(on, (dt) => {
    // a device that can't keep up gets a still picture instead of a stutter
    slow.current = dt > 0.06 ? slow.current + 1 : Math.max(0, slow.current - 1);
    if (slow.current > 8) { setLeft(0); return; }
    owed.current += dt;
    if (owed.current < 0.033) return; // about 30 frames a second is plenty for a drift
    const d = owed.current;
    owed.current = 0;
    clock.current += d;
    const t = clock.current, ease = Math.min(1, (left - d) / 2);
    setQuat((q) => applyDrag(q, smallTurn([Math.sin(t * 0.23), Math.cos(t * 0.17 + 1), 0.6 + 0.4 * Math.sin(t * 0.11)], 0.42 * d * Math.max(0, ease))));
    setLeft((v) => Math.max(0, v - d));
  });
  const onDrag = useCallback((dq) => { setLeft(0); setQuat((q) => applyDrag(q, dq)); }, []);
  return (
    <div className="hero-box" ref={box}>
      <div className="scene hero-stage">
        <Stage name="Spacecraft" quat={quat} onDrag={onDrag} gizmo={false} view={{ az: 0.7, el: 0.36, dist: 9.6 }}>
          <div className="stage-tools">
            <button type="button" className="tool" onClick={() => setLeft(left > 0 ? 0 : DRIFT_SECONDS)}>
              {left > 0 ? <><Pause size={15} /> Pause</> : <><Play size={15} /> Drift</>}
            </button>
          </div>
        </Stage>
      </div>
      <Live quat={quat} />
    </div>
  );
}

function Live({ quat }) {
  const T = useTheme();
  const Q = useMemo(() => quatToQ(quat), [quat]);
  const ea = QToEA(Q, [3, 2, 1]), sar = QToSAR(Q), q = toCourseQuat(quat);
  const row = (rep, name, values) => (
    <div style={{ "--c": T.rep[rep] }}><dt>{name}</dt><dd>{values.map((v, i) => <span key={i}>{v}</span>)}</dd></div>
  );
  return (
    <dl className="live">
      {row("dcm", "[Q] row 1", Q[0].map((v) => fmt(v, 3)))}
      {row("euler", "α β γ", [ea.alpha, ea.beta, ea.gamma].map((v) => `${deg(v, 1)}°`))}
      {row("sar", "û, θ", [...(sar.u || [0, 0, 0]).map((v) => fmt(v, 2)), `${fmt(sar.theta, 1)}°`])}
      {row("quat", "q", q.map((v) => fmt(v, 3)))}
    </dl>
  );
}

const FOUR = [
  { key: "dcm", name: "Direction cosine matrix", sym: "[Q]", n: "9 numbers", line: "Each row is a body axis seen from the inertial frame.", to: "/tutorial/direction-cosine-matrix" },
  { key: "euler", name: "Euler angles", sym: "α β γ", n: "3 numbers + a sequence", line: "Three turns, each about an axis of the frame before.", to: "/tutorial/euler-angles" },
  { key: "sar", name: "Single-axis rotation", sym: "û, θ", n: "4 numbers", line: "Any attitude is one turn about one axis.", to: "/tutorial/single-axis-rotation" },
  { key: "quat", name: "Quaternion", sym: "q", n: "4 numbers", line: "The SAR with half angles. What flight software stores.", to: "/tutorial/quaternions" },
];

const PLACES = [
  { to: "/tutorial", Pic: Pages, name: "Tutorial", line: "Six short chapters in the order the course teaches them, each with something to turn." },
  { to: "/playground", Pic: Craft, name: "Playground", line: "Drag, type, or replay any attitude as three turns or one." },
  { to: "/scenes", Pic: Strip, name: "Scenes", line: "Line up slews on a timeline and see how fast the spacecraft has to turn." },
  { to: "/sky", Pic: Night, name: "Sky", wip: true, line: "Photograph the stars and get your phone's attitude. Or ask where a satellite is." },
  { to: "/test-prep", Pic: Ticks, name: "Test Prep", line: "Fresh conversion problems, or check the numbers from your own homework." },
];

export default function Landing() {
  useTitle("See spacecraft attitude four ways");
  const T = useTheme();
  return (
    <Page>
      <section className="wrap hero">
        <div className="hero-copy">
          <h1 className="sad">
            <span><b>S</b>pacecraft <b>A</b>ttitude <b>D</b>ynamics</span>{" "}
            <span className="hl">doesn&apos;t have to be S.A.D.</span>
          </h1>
          <p className="lede" style={{ margin: "18px 0 26px", maxWidth: 520 }}>
            Turn a spacecraft and watch the same attitude change as a DCM, Euler angles, a single-axis rotation and a
            quaternion. Same notation as AE 426.
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link to="/playground" className="btn primary">Open the Playground <Arrow size={17} /></Link>
            <Link to="/tutorial" className="btn">Start the tutorial</Link>
          </div>
          <p className="hero-aside">Stuck on a homework problem? <Link className="link" to="/test-prep?mine">Check your own numbers</Link></p>
        </div>
        <Hero />
      </section>

      <section className="wrap" style={{ marginTop: 60 }}>
        <div className="places">
          {PLACES.map(({ to, Pic, name, line, wip }) => (
            <Link key={to} to={to} className="place">
              <Pic />
              <h2>{name}{wip && <> <Wip /></>}</h2>
              <p>{line}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="wrap" style={{ marginTop: 60 }}>
        <h2>Four ways to write one attitude</h2>
        <p className="dim" style={{ maxWidth: 640, margin: "10px 0 18px" }}>
          They all carry the same information, and each is handy for a different job. Each keeps its colour everywhere on the site.
        </p>
        <div className="reps">
          {FOUR.map((r) => {
            const G = REP_GLYPH[r.key];
            return (
              <Link key={r.key} to={r.to} className="rep-line" style={{ "--c": T.rep[r.key] }}>
                <G size={46} />
                <span className="rep-sym">{r.sym}</span>
                <span className="rep-what"><b>{r.name}</b><span>{r.line}</span></span>
                <span className="rep-n">{r.n}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="wrap coming" aria-labelledby="soon-t">
        <div>
          <div className="coming-t"><h2 id="soon-t">Coming up</h2><Wip /></div>
          <p className="dim">
            A first job for your first visit: point the dish at a star. After that, a chapter on motion, video for your report, and
            your own spacecraft model. And one day, a whole mission, from the push out of the deployer to the last burn.
          </p>
          <Link to="/whats-next" className="btn">See what&apos;s next <Arrow size={17} /></Link>
        </div>
        <img src={T.mode === "dark" ? soonDark : soonLight} alt="A design for the first visit. The spacecraft's dish faces a yellow star, and the four read-outs show its attitude."
          width="1280" height="720" loading="lazy" decoding="async" />
      </section>
    </Page>
  );
}

/* little section illustrations */

function Strip() {
  return (
    <svg width="74" height="64" viewBox="0 0 74 64" aria-hidden="true">
      <rect x="4" y="12" width="26" height="15" rx="4" fill="var(--ax2)" /><rect x="32" y="12" width="12" height="15" rx="4" fill="var(--edge)" /><rect x="46" y="12" width="24" height="15" rx="4" fill="var(--ax1)" />
      <path d="M4 54C10 54 11 36 17 36S24 54 30 54H46C51 54 52 40 58 40S65 54 70 54" fill="none" stroke="var(--edge)" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M38 6v52" stroke="var(--brand)" strokeWidth="2.4" /><path d="M33.5 3.5h9L38 9.5z" fill="var(--brand)" />
    </svg>
  );
}

function Pages() {
  return (
    <svg width="74" height="64" viewBox="0 0 74 64" aria-hidden="true">
      <rect x="20" y="6" width="44" height="52" rx="8" fill="var(--cardHi)" stroke="var(--line)" strokeWidth="2" transform="rotate(8 42 32)" />
      <rect x="10" y="6" width="44" height="52" rx="8" fill="var(--card)" stroke="var(--line)" strokeWidth="2" />
      {["dcm", "euler", "sar", "quat"].map((k, i) => (
        <g key={k}>
          <circle cx="20" cy={18 + i * 10} r="3.5" fill={`var(--${k})`} />
          <rect x="28" y={15.5 + i * 10} width={18 - (i % 2) * 6} height="5" rx="2.5" fill="var(--line)" />
        </g>
      ))}
    </svg>
  );
}

function Night() {
  return (
    <svg width="74" height="64" viewBox="0 0 74 64" aria-hidden="true">
      <rect x="19" y="4" width="36" height="56" rx="7" fill="#0D1322" stroke="var(--edge)" strokeWidth="2.4" />
      <path d="M26 42L33 27L42 31L48 16" fill="none" stroke="#7FA6F5" strokeWidth="1.8" strokeLinejoin="round" />
      {[[26, 42, 2.6], [33, 27, 2.2], [42, 31, 2], [48, 16, 2.9], [28, 14, 1.1], [45, 47, 1.3], [36, 51, 1], [25, 32, 0.9], [39, 19, 1]].map(([x, y, r]) => <circle key={`${x},${y}`} cx={x} cy={y} r={r} fill="#fff" />)}
      <circle cx="48" cy="16" r="6.4" fill="none" stroke="#fff" strokeWidth="1.5" />
    </svg>
  );
}

function Craft() {
  return (
    <svg width="74" height="64" viewBox="0 0 74 64" aria-hidden="true">
      <g transform="rotate(-18 37 32)">
        <rect x="3" y="26" width="22" height="12" rx="2" fill="#2852a8" />
        <rect x="49" y="26" width="22" height="12" rx="2" fill="#2852a8" />
        <path d="M3 32h22M49 32h22M14 26v12M60 26v12" stroke="rgba(170,200,255,.6)" strokeWidth="1" />
        <rect x="27" y="22" width="20" height="20" rx="3" fill="#d8a23a" />
        <path d="M37 22V8" stroke="var(--ax2)" strokeWidth="3" strokeLinecap="round" />
        <path d="M47 32h0" />
      </g>
      <circle cx="37" cy="32" r="27" fill="none" stroke="var(--brand)" strokeWidth="2.5" strokeDasharray="60 200" strokeLinecap="round" transform="rotate(200 37 32)" />
    </svg>
  );
}

function Ticks() {
  return (
    <svg width="74" height="64" viewBox="0 0 74 64" aria-hidden="true">
      <rect x="12" y="6" width="50" height="52" rx="10" fill="var(--card)" stroke="var(--line)" strokeWidth="2" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x="22" y={16 + i * 13} width="9" height="9" rx="3" fill={i < 2 ? "var(--ax1)" : "var(--line)"} />
          {i < 2 && <path d={`M24 ${20.5 + i * 13}l2 2 3.5 -4`} stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" />}
          <rect x="36" y={18 + i * 13} width={18 - i * 3} height="5" rx="2.5" fill="var(--line)" />
        </g>
      ))}
    </svg>
  );
}
