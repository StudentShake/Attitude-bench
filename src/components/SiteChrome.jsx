import { useLayoutEffect, useRef, useState } from "react";
import { NavLink, Link, useLocation } from "react-router-dom";
import * as m from "motion/react-m";
import { useThemeControls } from "../lib/theme.js";
import { motionReady, SLIDE } from "../lib/motion.js";
import { panelUsedHere } from "../lib/panelHere.js";
import { Sun, Moon, Mark, Book, Cube, Film, Pencil } from "./Icons.jsx";

const SECTIONS = [
  { to: "/tutorial", label: "Tutorial", Icon: Book },
  { to: "/playground", label: "Playground", Icon: Cube },
  { to: "/scenes", label: "Scenes", Icon: Film },
  { to: "/test-prep", label: "Test Prep", Icon: Pencil },
];

/** Early versions. Only What's next links to them until they're released. */
const EARLY = ["/sky", "/film"];

export function ThemeToggle() {
  const { mode, toggle } = useThemeControls();
  const next = mode === "dark" ? "light" : "dark";
  return (
    <button type="button" className="icon-btn" onClick={toggle}
      aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`}>
      {mode === "dark" ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

/** Where the current section sits. Measured inside the menu, so scrolling the page never moves the mark. */
function useMark(menu, pathname) {
  const [box, setBox] = useState(null);
  useLayoutEffect(() => {
    const read = () => {
      const on = menu.current.querySelector("[aria-current=page]");
      setBox((b) => (!on ? null : b && b.x === on.offsetLeft && b.width === on.offsetWidth ? b : { x: on.offsetLeft, width: on.offsetWidth }));
    };
    read();
    const watch = new ResizeObserver(read);
    watch.observe(menu.current);
    return () => watch.disconnect();
  }, [menu, pathname]);
  return box;
}

/** Stays on screen while pages change under it, so the marker can slide to where you went. */
export function SiteNav() {
  const { pathname } = useLocation();
  const menu = useRef(null);
  const mark = useMark(menu, pathname);
  return (
    <header className="nav">
      <a className="skip" href="#main">Skip to the page content</a>
      <div className="wrap nav-in">
        <Link to="/" className="brand" aria-label="Attitude Bench home">
          <Mark />
          <span className="brand-word">Attitude Bench</span>
        </Link>
        {/* along the top on wide screens, along the bottom (under your thumb) on phones */}
        <nav className="nav-links" aria-label="Sections" ref={menu}>
          {/* until the animation code is here a new mark is drawn each time, already in place */}
          {mark && <m.span key={motionReady() ? "on" : pathname} className="nav-on" initial={false} animate={mark} transition={SLIDE} aria-hidden="true" />}
          {SECTIONS.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}>
              <Icon size={20} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <NavLink to="/whats-next" className={({ isActive }) => `nav-next${isActive || EARLY.includes(pathname) ? " active" : ""}`}>What&apos;s next</NavLink>
        <ThemeToggle />
      </div>
    </header>
  );
}

/** @param workspace  a page that fills the window and has no footer (Playground, Scenes) */
export function Page({ children, workspace = false }) {
  const { pathname } = useLocation();
  return (
    <div className={`page${workspace ? " workspace" : ""}`}>
      <main id="main" tabIndex={-1}>{children}</main>
      {!workspace && (
        <footer className="wrap foot">
          <span>Follows the notation used in AE 426 at Embry-Riddle.</span>
          <span className="foot-links">
            {pathname !== "/whats-next" && <Link className="link" to="/whats-next">What&apos;s next</Link>}
            {panelUsedHere() && <Link className="link" to="/admin">Roadmap panel</Link>}
          </span>
        </footer>
      )}
    </div>
  );
}
