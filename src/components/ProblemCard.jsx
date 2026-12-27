import { useState } from "react";
import { Link } from "react-router-dom";
import Working from "./Working.jsx";
import Reveal from "./Reveal.jsx";
import { Check, Cross } from "./Icons.jsx";
import { useTheme } from "../lib/theme.js";
import { grade, diagnose } from "../lib/practice.js";
import { readNumber } from "../lib/readNumber.js";
import { quatToDCM } from "../lib/attitude.js";
import { fromCourseQuat, qFromQ, toCourseQuat, SARToQuat } from "../lib/course.js";
import { fmt } from "../lib/format.js";

/** The first move for each conversion. No numbers, so it helps without giving anything away. */
const HINT = {
  "ea-dcm": "Write out R₃(α), R₂(β) and R₁(γ). Then multiply them in the order [Q] = R₁(γ) R₂(β) R₃(α).",
  "dcm-ea": "Start with β, because Q₁₃ = −sin β. The other two angles come from the entries that share cos β.",
  "dcm-sar": "Start with θ, because the diagonal of [Q] adds up to 1 + 2 cos θ. Each part of û is a difference across the diagonal.",
  "sar-quat": "Halve θ first. Then q is û sin(θ/2) followed by cos(θ/2).",
  "quat-sar": "Start with the scalar, because q₄ = cos(θ/2).",
  "sar-dcm": "Every entry has uᵢ uⱼ (1 − cos θ). Add cos θ on the diagonal, or ± uₖ sin θ off it.",
  "ea-sar": "Go through the matrix: angles to [Q], then [Q] to û and θ.",
  "sar-ea": "Build [Q] from û and θ first. Then read the angles off it.",
  "dcm-quat": "Find û and θ from [Q]. Then halve the angle.",
  "quat-dcm": "Find û and θ from q. Then build [Q] from them.",
  "ea-quat": "Three steps: angles to [Q], [Q] to û and θ, then halve the angle.",
  "quat-ea": "Three steps: q to û and θ, then [Q], then the angles.",
};

const plain = /^\s*[-+−]?\d*\.?\d*\s*$/;
const course = (q) => toCourseQuat(q).map((v) => v.toFixed(6)).join(",");

/** The attitude a problem describes, for the link to the Playground. */
function attitudeOf(p) {
  if (p.Q) return qFromQ(p.Q);
  if (p.given.q || p.q) return fromCourseQuat(p.given.q || p.q);
  if (p.given.Q) return qFromQ(p.given.Q);
  return p.given.u ? fromCourseQuat(SARToQuat(p.given.u, p.given.theta)) : null;
}

export function AnswerBox({ field, value, onChange, onEnter, color, result, reveal, message }) {
  const [, base, sub] = /^([^_]+)(?:_(\w))?$/.exec(field.label);
  const read = value && !plain.test(value) ? readNumber(value) : null;
  return (
    <label className={`ans${result ? (result.ok ? " good" : " bad") : ""}`}>
      <span className="lbl" style={{ color: `color-mix(in srgb, ${color} 72%, var(--text))` }}>
        <span className="m">{base}</span>{sub && <sub>{sub}</sub>}{field.kind === "deg" && <span className="dim"> (deg)</span>}
      </span>
      <span className="ans-box">
        <input className="field" inputMode="text" autoComplete="off" spellCheck={false} value={value} onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") onEnter(); }} aria-label={field.label.replace("_", " ")} aria-invalid={(result && !result.ok) || message ? true : undefined} />
        {result && <span className="mark" role="img" aria-label={result.ok ? "Right" : "Not right"}>{result.ok ? <Check size={16} /> : <Cross size={16} />}</span>}
      </span>
      {message ? <span className="ans-note bad">{message}</span>
        : reveal ? <span className="ans-note">{fmt(field.value, field.kind === "deg" ? 2 : 4)}</span>
          : read && read.ok ? <span className="ans-note">= {fmt(read.value, 4)}</span> : null}
    </label>
  );
}

/**
 * Answer boxes with help in small steps: which ones are off, the likely slip,
 * a first move, and the full working only when you ask for it.
 * @param onFirstCheck called with true or false the first time an answer is checked
 */
export default function Answers({ p, tint, onFirstCheck, partial = false, children }) {
  const T = useTheme();
  const [ans, setAns] = useState({});
  const [checked, setChecked] = useState(null);
  const [counted, setCounted] = useState(false);
  const [hint, setHint] = useState(false);
  const [work, setWork] = useState(false);

  const check = () => {
    const read = Object.fromEntries(p.ask.map((fld) => [fld.id, String(ans[fld.id] ?? "").trim() ? readNumber(ans[fld.id]) : null]));
    const messages = Object.fromEntries(p.ask.filter((fld) => read[fld.id] && !read[fld.id].ok).map((fld) => [fld.id, read[fld.id].message]));
    const values = Object.fromEntries(p.ask.map((fld) => [fld.id, read[fld.id]?.ok ? String(read[fld.id].value) : ""]));
    const filled = p.ask.filter((fld) => values[fld.id] !== "");
    if (!filled.length) { setChecked({ res: {}, messages, text: Object.keys(messages).length ? null : "Type at least one answer first." }); return; }
    const res = Object.fromEntries(filled.map((fld) => [fld.id, grade(fld, values[fld.id])]));
    const right = filled.filter((fld) => res[fld.id].ok).length;
    const blank = p.ask.length - filled.length - Object.keys(messages).length;
    const all = right === p.ask.length || (partial && right === filled.length && !Object.keys(messages).length);
    const slip = right === filled.length ? null : diagnose(p, values);
    const n = `${right} of ${filled.length} right`;
    let text;
    if (all) text = p.ask.length === 1 ? "Correct." : partial && blank ? `All ${right} correct.` : "All correct.";
    else if (right === filled.length) text = blank ? `${right} right so far, ${blank} to go.` : `${n}.`;
    else text = slip ? `${n}.` : `${n}. Look again at the ones marked ✕.`;
    setChecked({ res, messages, all, slip, text });
    if (!counted && !work) { setCounted(true); onFirstCheck && onFirstCheck(all); }
  };
  const attitude = attitudeOf(p);

  return (
    <>
      <div className={`answers n${p.ask.length}`}>
        {p.ask.map((fld) => (
          <AnswerBox key={fld.id} field={fld} value={ans[fld.id] ?? ""} onEnter={check} result={checked?.res[fld.id]} reveal={work} message={checked?.messages[fld.id]}
            color={fld.color === "q" ? T.rep.quat : typeof fld.color === "number" ? T.axis[fld.color] : tint}
            onChange={(v) => {
              setAns((a) => ({ ...a, [fld.id]: v }));
              // an edited box loses its old mark, so a mark always belongs to what's on screen
              setChecked((c) => (c ? { ...c, res: { ...c.res, [fld.id]: undefined }, messages: { ...c.messages, [fld.id]: undefined } } : c));
            }} />
        ))}
      </div>
      <div role="status">
        <Reveal show={!!checked?.text}>
          <div className={`verdict${checked?.all ? " good" : checked?.res && Object.keys(checked.res).length ? "" : " plain"}`}>
            <b>{checked?.text}</b>{checked?.slip && <span>{checked.slip}</span>}
          </div>
        </Reveal>
        <Reveal show={hint}><div className="verdict plain"><b>First move</b><span>{HINT[p.type]}</span></div></Reveal>
      </div>
      <div className="prob-acts">
        <button type="button" className="btn primary" onClick={check}>Check</button>
        {!hint && !work && <button type="button" className="btn" onClick={() => setHint(true)}>Hint</button>}
        <button type="button" className="btn" aria-expanded={work} onClick={() => setWork((v) => !v)}>{work ? "Hide the working" : "Show the working"}</button>
        {children}
      </div>
      <Reveal show={work}><Working p={p} /></Reveal>
      {(work || checked?.all) && attitude && quatToDCM(attitude) && (
        <p className="prob-see"><Link className="link" to={`/playground?q=${course(attitude)}`}>See this attitude in the Playground</Link></p>
      )}
    </>
  );
}
