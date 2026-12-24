/** "u_x²(1−cθ)" -> u<sub>x</sub>²(1−cθ) */
function sym(str) {
  const parts = str.split(/_([xyz0-9])/);
  return parts.map((p, i) => (i % 2 ? <sub key={i}>{p}</sub> : p));
}

/** A bracketed matrix. `color(r, c)` can tint cells. */
export function Mat({ rows, digits = 4, color, size }) {
  const symbolic = typeof rows[0][0] === "string";
  const fmt = (v) => {
    if (typeof v === "string") return sym(v);
    const s = v.toFixed(digits);
    return /^-0\.?0*$/.test(s) ? s.slice(1) : s;
  };
  return (
    <span className={`mat${symbolic ? " sym" : ""}`} style={{ gridTemplateColumns: `repeat(${rows[0].length}, auto)`, fontSize: size }}>
      {rows.flatMap((row, r) => row.map((v, c) => (
        <span key={`${r}-${c}`} style={color ? { color: color(r, c) } : undefined}>{fmt(v)}</span>
      )))}
    </span>
  );
}
