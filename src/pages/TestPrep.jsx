import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Page } from "../components/SiteChrome.jsx";
import { Arrow } from "../components/Icons.jsx";
import { Mat } from "../components/Mat.jsx";
import Answers, { AnswerBox } from "../components/ProblemCard.jsx";
import { useTheme } from "../lib/theme.js";
import { TYPES, problemFrom, problemCode, parseCode, newSeed } from "../lib/practice.js";
import { FAMILIES, fieldsFor, ownProblem } from "../lib/ownProblem.js";
import { readNumber } from "../lib/readNumber.js";
import { fmt as f } from "../lib/format.js";
import { usePref, useTitle } from "../lib/hooks.js";

const SYM = { euler: "α β γ", dcm: "[Q]", sar: "û, θ", quat: "q" };
const FULL = { euler: "Euler angles", dcm: "DCM", sar: "Axis and angle", quat: "Quaternion" };
const ASK = {
  "ea-dcm": "Build [Q] and give these three entries.", "sar-dcm": "Build [Q] and give these two entries.", "quat-dcm": "Build [Q] and give these two entries.",
  "dcm-ea": "Find the 3-2-1 angles.", "sar-ea": "Find the 3-2-1 angles.", "quat-ea": "Find the 3-2-1 angles.",
  "dcm-sar": "Find the axis û and the angle θ.", "quat-sar": "Find the axis û and the angle θ.", "ea-sar": "Find the axis û and the angle θ.",
  "sar-quat": "Find the quaternion, scalar last.", "dcm-quat": "Find the quaternion, scalar last, with q₄ ≥ 0.", "ea-quat": "Find the quaternion, scalar last, with q₄ ≥ 0.",
};
const typeOf = (from, to) => TYPES.find((t) => t.from === from && t.to === to);

export default function TestPrep() {
  useTitle("Test Prep");
  const [params, setParams] = useSearchParams();
  const mine = params.has("mine");
  return (
    <Page>
      <div className="wrap prep">
        <div className="prep-head">
          <div>
            <h1>Test Prep</h1>
            <p className="lede">Work it on paper, type what you got, then check.</p>
          </div>
          <div className="seg" role="group" aria-label="What to work on">
            <button type="button" aria-pressed={!mine} onClick={() => setParams({}, { replace: true })}>Fresh problems</button>
            <button type="button" aria-pressed={mine} onClick={() => setParams({ mine: "" }, { replace: true })}>My own numbers</button>
          </div>
        </div>
        {mine ? <Mine /> : <Fresh params={params} setParams={setParams} />}
      </div>
    </Page>
  );
}

/* ---------- new problems ---------- */

function Given({ p }) {
  const T = useTheme();
  const g = p.given;
  if (g.ea) return <div className="given"><span className="given-tag">3-2-1</span><span><span className="m">α</span> = {f(g.ea[0], g.ea[0] % 1 ? 2 : 0)}°</span><span><span className="m">β</span> = {f(g.ea[1], g.ea[1] % 1 ? 2 : 0)}°</span><span><span className="m">γ</span> = {f(g.ea[2], g.ea[2] % 1 ? 2 : 0)}°</span></div>;
  if (g.Q) return <div className="given"><span>[Q] =</span> <Mat rows={g.Q} digits={4} color={(r) => `color-mix(in srgb, ${T.axis[r]} 72%, var(--text))`} /></div>;
  if (g.q) return <div className="given"><span className="given-tag">Scalar last</span><span><span className="m">q</span> = [ {g.q.map((v) => f(v)).join(",  ")} ]</span></div>;
  return <div className="given"><span><span className="m">û</span> = ({g.u.map((v) => f(v)).join(", ")})</span><span><span className="m">θ</span> = {g.theta}°</span></div>;
}

const randomType = (mode) => (mode === "mix" ? TYPES[Math.floor(Math.random() * TYPES.length)].key : mode);

function Fresh({ params, setParams }) {
  const T = useTheme();
  const [start] = useState(() => parseCode(params.get("p"))); // ?p=ea-sar.k3j9x2 opens that exact problem
  const [mode, setMode] = useState(start ? start.type : "mix");
  const [p, setP] = useState(() => (start ? problemFrom(start.type, start.seed) : problemFrom(randomType("mix"), newSeed())));
  const [tally, setTally] = usePref("practice", {});
  const [copied, setCopied] = useState(false);
  const code = problemCode(p.type, p.seed);
  const info = TYPES.find((t) => t.key === p.type);
  useEffect(() => { if (params.get("p") !== code) setParams({ p: code }, { replace: true }); }, [code, params, setParams]);

  const next = useCallback((m) => { setP(problemFrom(randomType(m), newSeed())); setCopied(false); }, []);
  const choose = (m) => { setMode(m); next(m); };
  const copy = async () => {
    const url = `${window.location.origin}/test-prep?p=${code}`;
    try { await navigator.clipboard.writeText(url); setCopied(true); } catch { window.prompt("Copy this link:", url); }
  };
  const count = (ok) => setTally((t) => { const [r, n] = t[p.type] || [0, 0]; return { ...t, [p.type]: [r + (ok ? 1 : 0), n + 1] }; });

  return (
    <div className="prep-grid">
      <section className="prob" style={{ "--c": T.rep[info.to] }} aria-labelledby="prob-t">
        <h2 id="prob-t"><span className="ins-sym" style={{ "--c": T.rep[info.from] }}>{SYM[info.from]}</span> <Arrow size={20} /> <span className="ins-sym">{SYM[info.to]}</span></h2>
        <p className="prob-ask">{ASK[p.type]}</p>
        <Given p={p} />
        <Answers key={code} p={p} tint={T.rep[info.to]} onFirstCheck={count}>
          <button type="button" className="btn push" onClick={() => next(mode)}>Next problem <Arrow size={16} /></button>
        </Answers>
        <p className="prob-foot">
          <span>Within 0.15° or 0.003 counts. Fractions and roots work too, like sqrt(3)/2.</span>
          <button type="button" className="link-btn" onClick={copy}>{copied ? "Link copied" : "Copy link to this problem"}</button>
        </p>
      </section>

      <aside className="map" aria-label="Choose a conversion">
        <div className="map-top">
          <h2>Conversions</h2>
          <button type="button" className={`btn sm${mode === "mix" ? " primary" : ""}`} aria-pressed={mode === "mix"} onClick={() => choose("mix")}>Mix them all</button>
        </div>
        <table>
          <thead><tr><th scope="col"><span className="sr-only">From</span></th>{FAMILIES.map((to) => <th key={to} scope="col" style={{ "--c": T.rep[to] }}><span className="sr-only">to </span>{SYM[to]}</th>)}</tr></thead>
          <tbody>
            {FAMILIES.map((from) => (
              <tr key={from}>
                <th scope="row" style={{ "--c": T.rep[from] }}><span className="sr-only">from </span>{SYM[from]}</th>
                {FAMILIES.map((to) => {
                  const t = typeOf(from, to);
                  if (!t) return <td key={to} aria-hidden="true" />;
                  const [r, n] = tally[t.key] || [0, 0];
                  const steps = (t.via?.length || 0) + 1;
                  return (
                    <td key={to}>
                      <button type="button" className={`map-cell${mode === t.key ? " on" : ""}`} aria-pressed={mode === t.key} style={{ "--c": T.rep[to], "--fill": n ? r / n : 0 }} onClick={() => choose(t.key)}
                        aria-label={`${FULL[from]} to ${FULL[to]}, ${steps} ${steps > 1 ? "steps" : "step"}${n ? `, ${r} of ${n} right first time` : ""}`}>
                        {n ? <b>{r}/{n}</b> : <span>{steps} {steps > 1 ? "steps" : "step"}</span>}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="map-note">
          Rows are what you&apos;re given, columns are what you find. Scores count your first check and stay in this browser.{" "}
          {Object.keys(tally).length > 0 && <button type="button" className="link-btn" onClick={() => setTally({})}>Clear scores</button>}
        </p>
      </aside>
    </div>
  );
}

/* ---------- numbers from someone's own homework ---------- */

const BLANK = { Q: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], ea: { alpha: 0, beta: 0, gamma: 0 }, sar: { u: [0, 0, 1], theta: 0 }, q: [0, 0, 0, 1] };
const shape = (family, v) => {
  const n = (id) => v[id];
  if (family === "euler") return { ea: [n("alpha"), n("beta"), n("gamma")] };
  if (family === "dcm") return { Q: [1, 2, 3].map((r) => [1, 2, 3].map((c) => n(`Q${r}${c}`))) };
  if (family === "sar") return { u: [n("ux"), n("uy"), n("uz")], theta: n("theta") };
  return { q: [n("q1"), n("q2"), n("q3"), n("q4")] };
};

function Pick({ label, value, onChange, skip }) {
  const T = useTheme();
  return (
    <div className="pick">
      <span className="lbl">{label}</span>
      <div className="seg" role="group" aria-label={label}>
        {FAMILIES.map((k) => <button key={k} type="button" disabled={k === skip} aria-pressed={value === k} style={{ "--c": T.rep[k] }} onClick={() => onChange(k)}>{FULL[k]}</button>)}
      </div>
    </div>
  );
}

function Mine() {
  const T = useTheme();
  const [from, setFrom] = useState("euler");
  const [to, setTo] = useState("dcm");
  const [given, setGiven] = useState({});
  const [touched, setTouched] = useState(false);
  const fields = fieldsFor(from, BLANK);
  const read = Object.fromEntries(fields.map((x) => [x.id, String(given[x.id] ?? "").trim() ? readNumber(given[x.id]) : null]));
  const ready = fields.every((x) => read[x.id]?.ok);
  const made = ready ? ownProblem(from, to, shape(from, Object.fromEntries(fields.map((x) => [x.id, read[x.id].value])))) : null;
  const color = (x) => (x.color === "q" ? T.rep.quat : typeof x.color === "number" ? T.axis[x.color] : T.rep[from]);

  return (
    <div className="mine">
      <section className="prob" style={{ "--c": T.rep[from] }}>
        <h2>What the problem gives you</h2>
        <Pick label="Given" value={from} skip={null} onChange={(k) => { setFrom(k); setGiven({}); setTouched(false); if (k === to) setTo(k === "dcm" ? "euler" : "dcm"); }} />
        <div className={`answers n${fields.length}`} onBlur={() => setTouched(true)}>
          {fields.map((x) => (
            <AnswerBox key={x.id} field={x} value={given[x.id] ?? ""} color={color(x)} onEnter={() => setTouched(true)} message={touched && read[x.id] && !read[x.id].ok ? read[x.id].message : null}
              onChange={(v) => setGiven((g) => ({ ...g, [x.id]: v }))} />
          ))}
        </div>
        <p className="prob-foot"><span>Course notation: 3-2-1 angles, scalar last, [Q] from inertial to body. Fractions and roots work, like 1/2 or sqrt(3)/2.</span></p>
      </section>
      <section className="prob" style={{ "--c": T.rep[to] }}>
        <h2>What you got</h2>
        <Pick label="Your answer" value={to} skip={from} onChange={setTo} />
        {!ready && <p className="empty">Fill in the given numbers first. Then type your answer here.</p>}
        {made && !made.ok && <div className="verdict"><b>Check what you were given</b><span>{made.message}</span></div>}
        {made && made.ok && <Answers key={`${from}${to}${JSON.stringify(given)}`} p={made.problem} tint={T.rep[to]} partial />}
      </section>
    </div>
  );
}
