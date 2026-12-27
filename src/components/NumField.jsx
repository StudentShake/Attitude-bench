import { useId, useState } from "react";
import { readNumber } from "../lib/readNumber.js";

/**
 * Number input that commits on Enter or blur, so typing "-0." isn't fought.
 * It reads fractions and roots (1/2, sqrt(3)/2). An entry it can't read stays
 * on screen with a message instead of turning into some other number.
 * With `step`, the up and down arrows nudge the value (Shift for ten steps).
 */
export default function NumField({ value, onCommit, color, label, suffix, style, step, disabled }) {
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState(null);
  const id = useId();
  const shown = draft !== null ? draft : value;
  const commit = () => {
    if (draft === null) return true;
    const r = readNumber(draft);
    if (!r.ok) { setError(r.message); return false; }
    setDraft(null);
    setError(null);
    onCommit(r.value);
    return true;
  };
  return (
    <span className="numfield" style={style}>
      <input
        className={`field${draft !== null ? " draft" : ""}${error ? " bad" : ""}`}
        style={{ "--c": color, color: color ? `color-mix(in srgb, ${color} 70%, var(--text))` : undefined, paddingRight: suffix ? 13 + 9 * suffix.length : undefined }}
        value={shown}
        inputMode="text"
        aria-label={label}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? id : undefined}
        spellCheck={false}
        autoComplete="off"
        disabled={disabled}
        onChange={(e) => { setDraft(e.target.value); setError(null); }}
        onFocus={(e) => e.target.select()}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter" && commit()) e.currentTarget.select();
          if (e.key === "Escape") { setDraft(null); setError(null); }
          if (step && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
            const r = readNumber(shown);
            if (!r.ok) return;
            e.preventDefault();
            setDraft(null);
            onCommit(Math.round((r.value + (e.key === "ArrowUp" ? 1 : -1) * step * (e.shiftKey ? 10 : 1)) * 1e6) / 1e6);
          }
        }}
      />
      {suffix && <span className="numfield-suffix" aria-hidden="true">{suffix}</span>}
      {error && <span className="numfield-error" id={id} role="alert">{error}</span>}
    </span>
  );
}
