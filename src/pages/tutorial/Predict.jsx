import { useState } from "react";
import Stage from "../../components/Stage.jsx";
import { useTheme, stepColor } from "../../lib/theme.js";
import { quatToQ } from "../../lib/course.js";
import { eulerFrame } from "../../lib/director.js";
import { reduceMotion, useTicker } from "../../lib/hooks.js";
import { Fig, M } from "./kit.jsx";

const SEQ = [3, 2, 1], ANGLES = [90, 90, 0];
const WAYS = ["+X", "−X", "+Y", "−Y", "+Z", "−Z"];

/** Which inertial direction a body axis points along after the first `t` turns. The engine answers, not this file. */
function direction(axis, t) {
  const row = quatToQ(eulerFrame(SEQ, ANGLES, t).quat)[axis];
  const i = row.findIndex((v) => Math.abs(v) > 0.99);
  return `${row[i] > 0 ? "+" : "−"}${"XYZ"[i]}`;
}

const QUESTIONS = [
  { ask: <>First turn: 90° about <M>Z</M>. Where will <M>y</M><sub>1</sub> point?</>, axis: 1, why: <><M>x</M> swung around to where <M>Y</M> was, so <M>y</M> moved on by the same 90°.</> },
  { ask: <>Second turn: 90° about that new <M>y</M><sub>1</sub>. Where will <M>x</M><sub>2</sub> point?</>, axis: 0, why: <>The turn is about <M>y</M><sub>1</sub>, not the old <M>Y</M>. That&apos;s what tips <M>x</M> over.</> },
];

/** Guess where an axis ends up, then watch the turn happen. */
export default function Predict() {
  const T = useTheme();
  const [k, setK] = useState(0);
  const [t, setT] = useState(0);
  const [goal, setGoal] = useState(0);
  const [picks, setPicks] = useState([null, null]);
  useTicker(t < goal, (dt) => setT((x) => Math.min(goal, x + dt / 1.8)));

  const q = QUESTIONS[k];
  const answer = direction(q.axis, k + 1);
  const pick = picks[k];
  const watched = t >= k + 1;
  const guess = (w) => {
    if (pick) return;
    setPicks(picks.map((p, i) => (i === k ? w : p)));
    setGoal(k + 1);
    if (reduceMotion()) setT(k + 1);
  };
  const again = () => { setK(0); setT(0); setGoal(0); setPicks([null, null]); };
  const frame = eulerFrame(SEQ, ANGLES, t);
  const moving = t < goal;
  const spin = moving && frame.spin ? { ...frame.spin, color: stepColor(T, SEQ, frame.step) } : null;

  return (
    <Fig caption="Guessing before you look makes the answer stick, even when the guess is wrong.">
      <div className="predict">
        <div className="scene predict-view">
          <Stage name="Two 90 degree turns" quat={frame.quat} spin={spin} ghosts={moving ? frame.ghosts : undefined} view={{ az: 0.62, el: 0.4, dist: 9.8 }} />
        </div>
        <div className="predict-ask">
          <h3>Guess first</h3>
          <p>{q.ask}</p>
          <div className="ways" role="group" aria-label="Your guess">
            {WAYS.map((w) => (
              <button key={w} type="button" className={`way${watched && w === answer ? " right" : ""}${watched && pick === w && w !== answer ? " wrong" : ""}${pick === w ? " on" : ""}`}
                style={{ "--c": T.axis["XYZ".indexOf(w[1])] }} aria-pressed={pick === w} disabled={!!pick && pick !== w && !(watched && w === answer)} onClick={() => guess(w)}>
                {w[0]}<M>{w[1]}</M>
              </button>
            ))}
          </div>
          <div role="status" className="predict-say">
            {pick && !watched && <p>Watch.</p>}
            {watched && <p><b>{pick === answer ? "Yes." : <>It points along {answer[0]}<M>{answer[1]}</M>.</>}</b> {q.why}</p>}
          </div>
          {watched && (k === 0
            ? <button type="button" className="btn sm primary" onClick={() => setK(1)}>Second turn</button>
            : <button type="button" className="btn sm" onClick={again}>Start again</button>)}
        </div>
      </div>
    </Fig>
  );
}
