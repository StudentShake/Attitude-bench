import { Component } from "react";

/** If something breaks while drawing, keep the page usable and say what to do. */
export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { console.error(error); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="wrap" style={{ padding: "64px 20px", maxWidth: 640 }}>
        <h1 style={{ fontSize: 34 }}>This page stopped working</h1>
        <p className="lede" style={{ margin: "14px 0 22px" }}>
          Reload it to try again. If it keeps happening, the tutorial and Test Prep don&apos;t depend on this page.
        </p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="button" className="btn primary" onClick={() => window.location.reload()}>Reload the page</button>
          <a className="btn" href="/test-prep">Go to Test Prep</a>
        </div>
      </div>
    );
  }
}
