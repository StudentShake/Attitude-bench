import { useEffect, useRef, useState } from "react";
import { useTheme } from "../lib/theme.js";
import { Layers } from "./Icons.jsx";

const ROWS = [
  ["body", <>Body frame <span className="m">x y z</span></>, "axes"],
  ["inertial", <>Inertial frame <span className="m">X Y Z</span></>, "dashed"],
  ["sar", <>Single-turn axis <span className="m">û</span></>, "sar"],
  ["rings", "Turn rings", "ring"],
];

function Key({ kind }) {
  const T = useTheme();
  if (kind === "ring") return <svg width="22" height="12" aria-hidden="true"><ellipse cx="11" cy="6" rx="9.5" ry="4.5" fill="none" stroke={T.axis[2]} strokeWidth="2" /></svg>;
  return (
    <svg width="22" height="12" aria-hidden="true">
      {kind === "axes" && [0, 1, 2].map((i) => <line key={i} x1="1" x2="21" y1={2 + i * 4} y2={2 + i * 4} stroke={T.axis[i]} strokeWidth="2.4" />)}
      {kind === "dashed" && <line x1="1" x2="21" y1="6" y2="6" stroke={T.inertial} strokeWidth="2.4" strokeDasharray="4 3" />}
      {kind === "sar" && <line x1="1" x2="21" y1="6" y2="6" stroke={T.rep.sar} strokeWidth="3" />}
    </svg>
  );
}

/** What the 3D view draws, kept in one place so it doesn't compete with the numbers. */
export default function ViewMenu({ value, onChange, only }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null), btn = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const out = (e) => { if (!box.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") { setOpen(false); btn.current.focus(); } };
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", esc); };
  }, [open]);
  const rows = only ? ROWS.filter(([k]) => only.includes(k)) : ROWS;
  return (
    <div className="menu" ref={box}>
      <button type="button" ref={btn} className="tool" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Layers size={17} /> <span>View</span>
      </button>
      {open && (
        <div className="menu-pop" role="group" aria-label="What the 3D view shows">
          {rows.map(([k, label, kind]) => (
            <label key={k} className="menu-row">
              <input type="checkbox" checked={value[k]} onChange={(e) => onChange({ ...value, [k]: e.target.checked })} />
              <span>{label}</span><Key kind={kind} />
            </label>
          ))}
          <div className="menu-row col">
            <span id="craft-lab">Spacecraft</span>
            <div className="seg" role="group" aria-labelledby="craft-lab">
              {[["solid", "Solid"], ["ghost", "Outline"], ["hidden", "Off"]].map(([k, l]) => (
                <button key={k} type="button" aria-pressed={value.craft === k} onClick={() => onChange({ ...value, craft: k })}>{l}</button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
