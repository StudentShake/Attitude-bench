/** How far along something is, as a shape, so it never depends on colour. */
export default function StateMark({ state, size = 16 }) {
  return (
    <svg className="state-mark" width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      {state === "out" && <><circle cx="8" cy="8" r="7" fill="currentColor" stroke="none" /><path className="state-cut" d="M4.7 8.3l2.3 2.3 4.4-4.9" strokeLinecap="round" strokeLinejoin="round" /></>}
      {state === "now" && <><circle cx="8" cy="8" r="6.1" /><path d="M8 1.9a6.1 6.1 0 0 1 0 12.2z" fill="currentColor" stroke="none" /></>}
      {state === "planned" && <circle cx="8" cy="8" r="6.1" />}
      {state === "maybe" && <circle cx="8" cy="8" r="6.1" strokeDasharray="2.6 2.2" />}
      {state === "waiting" && <circle cx="8" cy="8" r="2.2" fill="currentColor" stroke="none" />}
    </svg>
  );
}
