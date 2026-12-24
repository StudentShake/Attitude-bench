import { useCallback, useEffect, useRef, useState } from "react";

/** True when the person has asked for less motion. */
export const reduceMotion = () => {
  try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; }
};

/** Follow a media query. */
export function useMedia(query) {
  const [on, setOn] = useState(() => { try { return window.matchMedia(query).matches; } catch { return false; } });
  useEffect(() => {
    const m = window.matchMedia(query);
    const f = () => setOn(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, [query]);
  return on;
}

/** Browser tab title for a page. */
export function useTitle(title) {
  useEffect(() => { document.title = `${title} · Attitude Bench`; }, [title]);
}

/**
 * A value with undo and redo. set() records a step. A drag calls preview() many
 * times and commit() once on release, so it undoes in one go.
 */
export function useHistory(initial) {
  const [h, setH] = useState(() => ({ past: [], now: typeof initial === "function" ? initial() : initial, next: [], base: null }));
  const value = (v, now) => (typeof v === "function" ? v(now) : v);
  const set = useCallback((v) => setH((s) => {
    const now = value(v, s.now), from = s.base ?? s.now;
    return now === from ? s : { past: [...s.past.slice(-99), from], now, next: [], base: null };
  }), []);
  const preview = useCallback((v) => setH((s) => ({ ...s, base: s.base ?? s.now, now: value(v, s.now) })), []);
  const commit = useCallback(() => setH((s) => {
    if (s.base === null) return s;
    return s.base === s.now ? { ...s, base: null } : { past: [...s.past.slice(-99), s.base], now: s.now, next: [], base: null };
  }), []);
  const undo = useCallback(() => setH((s) => (s.past.length
    ? { past: s.past.slice(0, -1), now: s.past[s.past.length - 1], next: [s.now, ...s.next], base: null } : s)), []);
  const redo = useCallback(() => setH((s) => (s.next.length
    ? { past: [...s.past, s.now], now: s.next[0], next: s.next.slice(1), base: null } : s)), []);
  return { now: h.now, set, preview, commit, undo, redo, canUndo: h.past.length > 0, canRedo: h.next.length > 0 };
}

const typing = (el) => el && (el.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) && el.type !== "range";

/**
 * Page-wide shortcuts: { " ": fn, "mod+z": fn, "shift+arrowleft": fn }.
 * Ignored while typing in a box. Space presses a button you reached with Tab,
 * as usual, but after a mouse click it plays, so clicking Save and then
 * pressing Space doesn't save twice.
 */
export function useShortcuts(map) {
  const ref = useRef(map);
  useEffect(() => { ref.current = map; });
  useEffect(() => {
    let clicked = false;
    const pointer = () => { clicked = true; };
    const on = (e) => {
      if (e.key === "Tab") clicked = false;
      const key = e.key.toLowerCase();
      const name = `${e.ctrlKey || e.metaKey ? "mod+" : ""}${e.shiftKey && key.length > 1 ? "shift+" : ""}${e.shiftKey && key === "z" ? "shift+" : ""}${e.altKey ? "alt+" : ""}${key}`;
      const f = ref.current[name];
      if (!f || typing(e.target)) return;
      const control = e.target.closest && e.target.closest("button, a, summary, [role=button]");
      if (key === " " && control) { if (!clicked) return; control.blur(); }
      e.preventDefault();
      f(e);
    };
    window.addEventListener("pointerdown", pointer, true);
    window.addEventListener("keydown", on);
    return () => { window.removeEventListener("pointerdown", pointer, true); window.removeEventListener("keydown", on); };
  }, []);
}

/** A value that settles: updates only after it has been still for a moment. Used for spoken summaries. */
export function useSettled(value, ms = 700) {
  const [v, setV] = useState(value);
  useEffect(() => { const id = setTimeout(() => setV(value), ms); return () => clearTimeout(id); }, [value, ms]);
  return v;
}

/** Call fn(seconds since the last frame) on every frame while active. */
export function useTicker(active, fn) {
  const ref = useRef(fn);
  useEffect(() => { ref.current = fn; });
  useEffect(() => {
    if (!active) return undefined;
    let raf, last = 0;
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      ref.current(dt);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active]);
}

/** A small setting remembered in this browser. */
export function usePref(key, init) {
  const k = `attitude-bench:${key}`;
  const [v, setV] = useState(() => {
    try { const s = localStorage.getItem(k); return s ? JSON.parse(s) : init; } catch { return init; }
  });
  useEffect(() => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage is off: fine */ } }, [k, v]);
  return [v, setV];
}
