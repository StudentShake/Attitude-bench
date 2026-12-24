import { useId, useState } from "react";
import Spoiler from "./Spoiler.jsx";
import { Eye, EyeOff, Info } from "./Icons.jsx";
import { stepAxis } from "../lib/format.js";

/** Z, then y₁, then x₂. */
export function StepAxis({ seq, k }) {
  const { letter, sub } = stepAxis(seq, k);
  return <span className="m">{letter}{sub && <sub>{sub}</sub>}</span>;
}

/**
 * One representation in the read-out panel. All four share one surface, so
 * they can be compared at a glance, and each keeps its own colour.
 */
export function Instrument({ rep, symbol, name, aside, help, hidden, onHide, resetKey, children }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <section className="ins" style={{ "--c": `var(--${rep})` }} aria-labelledby={`${id}n`}>
      <header className="ins-head">
        <span className="ins-sym" aria-hidden="true">{symbol}</span>
        <h2 className="ins-name" id={`${id}n`}>{name}</h2>
        {aside}
        <span className="ins-tools">
          {help && (
            <button type="button" className="ghost-btn" aria-expanded={open} aria-controls={`${id}h`} aria-label={`About ${name}`} onClick={() => setOpen((o) => !o)}>
              <Info size={18} />
            </button>
          )}
          {onHide && (
            <button type="button" className="ghost-btn" aria-pressed={hidden} aria-label={`Hide ${name}`} title={hidden ? "Show the numbers" : "Hide the numbers"} onClick={() => onHide(!hidden)}>
              {hidden ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          )}
        </span>
      </header>
      {help && <div className="ins-help" id={`${id}h`} hidden={!open}>{help}</div>}
      <Spoiler hidden={hidden} resetKey={resetKey}>{children}</Spoiler>
    </section>
  );
}

/** A labelled number in a read-out. */
export function Cell({ label, color, children }) {
  return (
    <div className="cell" style={{ "--c": color }}>
      <span className="cell-lab">{label}</span>
      {children}
    </div>
  );
}
