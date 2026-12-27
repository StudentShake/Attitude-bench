import * as m from "motion/react-m";
import StateMark from "./StateMark.jsx";
import { motionReady, OPEN, SLIDE } from "../lib/motion.js";
import "./strip.css";

/**
 * The plan as blocks on a time axis, like the scenes on a timeline.
 * @param blocks  [{ id, name, short, tick, grow, state, says, done (0 to 1), today (0 to 1, where the day falls) }, …]
 * @param at      id of the block you're on
 * @param head    a motion value in pixels, for a playhead that moves
 */
export default function PlanStrip({ blocks, at, head, onPick, label, rowRef }) {
  return (
    <nav className="strip" aria-label={label}>
      <ol className="strip-row" ref={rowRef}>
        {blocks.map((b) => (
          <li key={b.id} style={{ flexGrow: b.grow }}>
            <span className="strip-tick" aria-hidden="true">{b.tick}</span>
            <a href={`#${b.id}`} className={`strip-block is-${b.state}`} aria-current={at === b.id ? "true" : undefined} onClick={onPick ? (e) => onPick(e, b.id) : undefined}>
              {b.done > 0 && <m.i key={motionReady() ? "m" : b.done} className="strip-done" initial={false} animate={{ scaleX: b.done }} transition={OPEN} />}
              {at === b.id && <m.span className="strip-on" layoutId="strip-on" layoutDependency={at} transition={SLIDE} aria-hidden="true" />}
              <span className="strip-in"><StateMark state={b.state} /><span className="strip-name">{b.name}</span><span className="strip-short">{b.short}<span className="sr-only"> {b.name}</span></span><span className="sr-only">, {b.says}</span></span>
            </a>
            {b.today !== null && b.today !== undefined && <span className="strip-today" style={{ left: `${b.today * 100}%` }}>Today</span>}
          </li>
        ))}
        {head && <m.li className="strip-head" style={{ x: head }} aria-hidden="true" />}
      </ol>
    </nav>
  );
}
