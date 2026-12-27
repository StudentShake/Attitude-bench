import { useState } from "react";
import { AnimatePresence, useIsPresent } from "motion/react";
import * as m from "motion/react-m";
import { motionReady, OPEN } from "../lib/motion.js";

const SHUT = { height: 0, opacity: 0 };

/** Clips its content only while it moves, so focus outlines stay whole once it's open. */
function Body({ children, ...rest }) {
  const here = useIsPresent();
  const [moving, setMoving] = useState(motionReady);
  return (
    <m.div {...rest} style={{ overflow: moving || !here ? "hidden" : "visible" }} initial={moving ? SHUT : false} animate={{ height: "auto", opacity: 1 }} exit={SHUT} transition={OPEN} onAnimationComplete={() => setMoving(false)}>
      {children}
    </m.div>
  );
}

/** Opens and closes in place, so what's below slides instead of jumping. */
export default function Reveal({ show, children, className, id }) {
  return <AnimatePresence initial={false}>{show && <Body key="in" id={id} className={className}>{children}</Body>}</AnimatePresence>;
}
