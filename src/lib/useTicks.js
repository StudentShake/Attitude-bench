import { useCallback, useEffect, useMemo, useState } from "react";
import { PUBLISHED } from "../data/published.js";
import { mergeTicks, setDone, setHours, unpublished } from "./progress.js";

const KEY = "attitude-bench:ticks";
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const write = (ticks) => { try { localStorage.setItem(KEY, JSON.stringify(ticks)); return true; } catch { return false; } };

/**
 * The published ticks with this device's own on top. A tick is kept the moment
 * it's made. Two tabs, or a tab left open overnight, never undo each other.
 */
export function useTicks() {
  const [mine, setMine] = useState(read);
  const [kept, setKept] = useState(true);
  useEffect(() => {
    const other = (e) => { if (e.key === KEY) setMine((m) => mergeTicks(m, read())); };
    window.addEventListener("storage", other);
    return () => window.removeEventListener("storage", other);
  }, []);
  const ticks = useMemo(() => mergeTicks(PUBLISHED, mine), [mine]);
  const change = useCallback((id, edit) => {
    const now = mergeTicks(read(), mine);
    const next = { ...now, [id]: edit(mergeTicks(PUBLISHED, now))[id] };
    setKept(write(next));
    setMine(next);
  }, [mine]);
  return {
    ticks,
    kept,
    changes: useMemo(() => unpublished(mine, PUBLISHED), [mine]),
    tick: useCallback((id, done) => change(id, (all) => setDone(all, id, done)), [change]),
    time: useCallback((id, hours) => change(id, (all) => setHours(all, id, hours)), [change]),
  };
}
