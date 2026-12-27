import { useId } from "react";
import * as m from "motion/react-m";
import { SLIDE } from "../lib/motion.js";

/**
 * One choice out of a few. The highlight slides to the one you pick.
 * @param options  [[value, text, colour?], …]
 * @param skip     a value that can't be picked right now
 */
export default function Seg({ label, labelledBy, value, onChange, options, className = "", skip, as: Box = "div", style }) {
  const id = useId();
  return (
    <Box className={`seg${className ? ` ${className}` : ""}`} role="group" aria-label={label} aria-labelledby={labelledBy} style={style}>
      {options.map(([key, text, color]) => (
        <button key={String(key)} type="button" aria-pressed={key === value} disabled={skip !== undefined && key === skip} style={color ? { "--c": color } : undefined} onClick={() => onChange(key)}>
          {key === value && <m.span className="seg-on" layoutId={id} layoutDependency={value} transition={SLIDE} aria-hidden="true" />}
          <span className="seg-txt">{text}</span>
        </button>
      ))}
    </Box>
  );
}
