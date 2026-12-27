import { lazy, Suspense, useCallback, useEffect, useId, useRef, useState } from "react";
import FlatView from "./FlatView.jsx";
import { sayAttitude } from "../lib/describe.js";

const Viewport = lazy(() => import("./Viewport.jsx"));

// once one view has failed, the next one goes straight to the flat drawing
let noWebGL = false;

/**
 * The 3D view with everything around it that a canvas can't provide: a name,
 * a description, keyboard control, a flat drawing while the 3D code loads and
 * the same drawing for good when the browser has no WebGL.
 *
 * Keyboard, once the view has focus:
 *   X Y Z        pick a body axis
 *   ← →          turn about it by 5° (with Shift, 1°)
 *   ↑ ↓          tip the camera, + − zoom, 0 back to the corner view
 *
 * @param quiet  leave the numbers out of the description (during a quiz)
 */
export default function Stage({ name = "Spacecraft", onTurn, onTurnEnd, activeAxis = 2, onAxis, children, className = "", quiet = false, ...view }) {
  const [flat, setFlat] = useState(() => noWebGL);
  const [hint, setHint] = useState(false);
  const [focused, setFocused] = useState(false);
  const own = useRef(null);
  const api = view.api || own;
  const id = useId();
  const timer = useRef(0);
  const fail = useCallback(() => { noWebGL = true; setFlat(true); }, []);
  const blocked = useCallback(() => {
    setHint(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setHint(false), 1400);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const onKey = (e) => {
    if (e.target !== e.currentTarget || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase(), v = api.current;
    let used = true;
    if ("xyz".includes(k) && k.length === 1 && onAxis) onAxis("xyz".indexOf(k));
    else if ((k === "arrowleft" || k === "arrowright") && onTurn) {
      onTurn(activeAxis, (k === "arrowright" ? 1 : -1) * (e.shiftKey ? 1 : 5));
      onTurnEnd && onTurnEnd();
    } else if (k === "arrowup" && v) v.orbit(0, 0.12);
    else if (k === "arrowdown" && v) v.orbit(0, -0.12);
    else if ((k === "+" || k === "=") && v) v.zoom(0.88);
    else if (k === "-" && v) v.zoom(1.14);
    else if (k === "0" && v) v.snap(null);
    else used = false;
    if (used) { e.preventDefault(); e.stopPropagation(); }
  };

  const plain = (
    <FlatView quat={view.quat} sar={view.sar} showInertial={view.showInertial} showBody={view.showBody} craft={view.craft} highlight={view.highlight}
      onDrag={flat ? view.onDrag : undefined} note={flat ? "This browser can't draw 3D here, so this is a flat view. Every number still works." : null} />
  );

  return (
    <div className={`stage ${className}`} role="group" aria-label={name} aria-describedby={id} tabIndex={onTurn ? 0 : undefined}
      onKeyDown={onKey} onFocus={(e) => setFocused(e.target === e.currentTarget && e.target.matches(":focus-visible"))} onBlur={() => setFocused(false)}>
      <p id={id} className="sr-only">
        {!quiet && sayAttitude(view.quat)}{onTurn && " Press X, Y or Z to pick a body axis, then the left and right arrows to turn about it."}
      </p>
      {flat ? plain : (
        <Suspense fallback={plain}>
          <Viewport {...view} api={api} activeRing={focused ? activeAxis : view.activeRing ?? null} onTurn={onTurn} onTurnEnd={onTurnEnd} onFail={fail} onBlocked={blocked} />
        </Suspense>
      )}
      {children}
      <div className={`stage-msg${hint ? " on" : ""}`} aria-hidden="true">Hold Ctrl and scroll to zoom</div>
      {focused && onTurn && (
        <div className="stage-keys" aria-hidden="true">
          <kbd>←</kbd><kbd>→</kbd> turn about <span className="m">{"xyz"[activeAxis]}</span><sub>B</sub> <kbd>X</kbd><kbd>Y</kbd><kbd>Z</kbd> change axis <kbd>Shift</kbd> 1° steps
        </div>
      )}
    </div>
  );
}
