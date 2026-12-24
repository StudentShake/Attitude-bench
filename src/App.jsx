import { lazy, Suspense, useEffect, useRef } from "react";
import { BrowserRouter, Routes, Route, useLocation, Link } from "react-router-dom";
import ThemeProvider from "./components/ThemeProvider.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import { Page } from "./components/SiteChrome.jsx";
import { useTitle } from "./lib/hooks.js";
import Landing from "./pages/Landing.jsx";

const Playground = lazy(() => import("./pages/Playground.jsx"));
const Scenes = lazy(() => import("./pages/Scenes.jsx"));
const TestPrep = lazy(() => import("./pages/TestPrep.jsx"));
const Tutorial = lazy(() => import("./pages/tutorial/TutorialLayout.jsx"));

// most pages have a 3D view: fetch its code alongside the page, not after it
if (!/^\/(test-prep|tutorial\/the-math)/.test(window.location.pathname)) import("./components/Viewport.jsx");

/** After a page change, start a screen reader and the Tab key at the new page's heading. */
function FocusOnNavigate() {
  const { pathname } = useLocation();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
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
      <BrowserRouter>
        <FocusOnNavigate />
        <ErrorBoundary>
          <Suspense fallback={<div className="page-wait" role="status"><span>Loading</span></div>}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/playground" element={<Playground />} />
              <Route path="/scenes" element={<Scenes />} />
              <Route path="/test-prep" element={<TestPrep />} />
              <Route path="/tutorial/*" element={<Tutorial />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </BrowserRouter>
    </ThemeProvider>
  );
}
