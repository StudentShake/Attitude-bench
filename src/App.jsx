import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from "react";
import { BrowserRouter, Routes, Route, useLocation, useNavigationType, Link } from "react-router-dom";
import { LazyMotion, MotionConfig, useReducedMotion } from "motion/react";
import ThemeProvider from "./components/ThemeProvider.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import { Page, SiteNav } from "./components/SiteChrome.jsx";
import { useTitle } from "./lib/hooks.js";
import { loadMotion, SLIDE } from "./lib/motion.js";
import Landing from "./pages/Landing.jsx";

const Playground = lazy(() => import("./pages/Playground.jsx"));
const Scenes = lazy(() => import("./pages/Scenes.jsx"));
const TestPrep = lazy(() => import("./pages/TestPrep.jsx"));
const Tutorial = lazy(() => import("./pages/tutorial/TutorialLayout.jsx"));
const Sky = lazy(() => import("./pages/sky/Sky.jsx"));
const Film = lazy(() => import("./pages/film/Film.jsx"));
const WhatsNext = lazy(() => import("./pages/WhatsNext.jsx"));
const Admin = lazy(() => import("./pages/Admin.jsx"));

// most pages have a 3D view: fetch its code alongside the page, not after it
if (!/^\/(sky|film|test-prep|whats-next|admin|tutorial\/the-math)/.test(window.location.pathname)) import("./components/Viewport.jsx");

/** The animation library, loaded late. With "reduce motion" on, every change is instant. */
function Moving({ children }) {
  const still = useReducedMotion();
  return (
    <LazyMotion features={loadMotion} strict>
      <MotionConfig reducedMotion="user" skipAnimations={!!still} transition={SLIDE}>{children}</MotionConfig>
    </LazyMotion>
  );
}

/** After a page change: start at the top, and start a screen reader and the Tab key at the new page's heading. */
function OnNavigate() {
  const { pathname, hash } = useLocation();
  const how = useNavigationType();
  const at = useRef(pathname), first = useRef(true);
  useLayoutEffect(() => {
    if (at.current === pathname) return;
    at.current = pathname;
    if (how !== "POP" && !hash) window.scrollTo(0, 0); // going back keeps the place you left
  }, [pathname, how, hash]);
  useEffect(() => {
    if (first.current) { first.current = false; return undefined; }
    const id = setTimeout(() => {
      const h = document.querySelector("main h1");
      if (h && !window.location.hash) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    }, 60);
    return () => clearTimeout(id);
  }, [pathname]);
  return null;
}

function NotFound() {
  useTitle("Page not found");
  return (
    <Page>
      <div className="wrap" style={{ padding: "64px 20px", maxWidth: 640 }}>
        <h1 style={{ fontSize: 34 }}>There&apos;s no page at this address</h1>
        <p className="lede" style={{ margin: "14px 0 22px" }}>The link may be old or missing a character.</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link className="btn primary" to="/playground">Open the Playground</Link>
          <Link className="btn" to="/tutorial">Go to the tutorial</Link>
        </div>
      </div>
    </Page>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <Moving>
        <BrowserRouter>
          <OnNavigate />
          <SiteNav />
          <ErrorBoundary>
            <Suspense fallback={<div className="page-wait" role="status"><span>Loading</span></div>}>
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/playground" element={<Playground />} />
                <Route path="/scenes" element={<Scenes />} />
                <Route path="/sky" element={<Sky />} />
                <Route path="/film" element={<Film />} />
                <Route path="/test-prep" element={<TestPrep />} />
                <Route path="/tutorial/*" element={<Tutorial />} />
                <Route path="/whats-next" element={<WhatsNext />} />
                <Route path="/admin" element={<Admin />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </BrowserRouter>
      </Moving>
    </ThemeProvider>
  );
}
