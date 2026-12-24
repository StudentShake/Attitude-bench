import { NavLink, Link } from "react-router-dom";
import { useThemeControls } from "../lib/theme.js";
import { Sun, Moon, Mark, Book, Cube, Film, Pencil } from "./Icons.jsx";

const SECTIONS = [
  { to: "/tutorial", label: "Tutorial", Icon: Book },
  { to: "/playground", label: "Playground", Icon: Cube },
  { to: "/scenes", label: "Scenes", Icon: Film },
  { to: "/test-prep", label: "Test Prep", Icon: Pencil },
];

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

export function SiteNav() {
  return (
    <header className="nav">
      <a className="skip" href="#main">Skip to the page content</a>
      <div className="wrap nav-in">
        <Link to="/" className="brand" aria-label="Attitude Bench home">
          <Mark />
          <span className="brand-word">Attitude Bench</span>
        </Link>
        {/* along the top on wide screens, along the bottom (under your thumb) on phones */}
        <nav className="nav-links" aria-label="Sections">
          {SECTIONS.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}>
              <Icon size={20} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <ThemeToggle />
      </div>
    </header>
  );
}

/** @param workspace  a page that fills the window and has no footer (Playground, Scenes) */
export function Page({ children, workspace = false }) {
  return (
    <div className={`page${workspace ? " workspace" : ""}`}>
      <SiteNav />
      <main id="main" tabIndex={-1}>{children}</main>
      {!workspace && (
        <footer className="wrap faint tiny" style={{ padding: "28px 20px 34px" }}>
          Follows the notation used in AE 426 at Embry-Riddle.
        </footer>
      )}
    </div>
  );
}
