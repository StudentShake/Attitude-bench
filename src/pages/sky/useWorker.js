import { useCallback, useEffect, useRef } from "react";

/** Send a job to the Sky page's worker. `note` hears about progress, and the promise gets the answer. */
export function useWorker() {
  const w = useRef(null), jobs = useRef(new Map()), n = useRef(0);
  const stop = useCallback(() => {
    if (w.current) w.current.terminate();
    w.current = null;
    for (const j of jobs.current.values()) j.no(new Error("stopped"));
    jobs.current.clear();
  }, []);
  useEffect(() => stop, [stop]);
  const send = useCallback((msg, { note, move } = {}) => {
    if (!w.current) {
      w.current = new Worker(new URL("../../lib/sky.worker.js", import.meta.url), { type: "module" });
      w.current.onmessage = ({ data }) => {
        const j = jobs.current.get(data.id);
        if (!j) return;
        if (data.error) { jobs.current.delete(data.id); j.no(new Error(data.error)); }
        else if (data.done) { jobs.current.delete(data.id); j.yes(data.done); }
        else j.note?.(data);
      };
      w.current.onerror = () => stop();
    }
    const id = ++n.current;
    return new Promise((yes, no) => { jobs.current.set(id, { yes, no, note }); w.current.postMessage({ ...msg, id }, move || []); });
  }, [stop]);
  return { send, stop };
}
