import { AnimatePresence, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { motionReady, OPEN, STILL } from "../lib/motion.js";

const SHUT = { height: 0, opacity: 0, overflow: "hidden" };

/** Opens and closes in place, so what's below slides instead of jumping. */
export default function Reveal({ show, children, className = "" }) {
  const still = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {show && (
        <m.div key="in" className={className} initial={motionReady() && !still ? SHUT : false} exit={SHUT} transition={still ? STILL : OPEN}
          animate={{ height: "auto", opacity: 1, transitionEnd: { overflow: "visible" } }}>
          {children}
        </m.div>
      )}
    </AnimatePresence>
  );
}
