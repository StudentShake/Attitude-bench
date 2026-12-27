/** Fixed decimals, without "-0.00". */
export const fmt = (v, p = 4) => {
  if (!isFinite(v)) return "?";
  const s = v.toFixed(p);
  return /^-0\.?0*$/.test(s) ? s.slice(1) : s;
};

/** An angle in [0, 360): 359.99997 reads as 0.00, not 360.00. */
export const deg = (v, p = 2) => { const s = fmt(v, p); return s === (360).toFixed(p) ? (0).toFixed(p) : s; };

export const GREEK = ["α", "β", "γ"];

/** Which axis step k of a sequence turns about, in the course's frame names: Z, then y₁, then x₂. */
export function stepAxis(seq, k) {
  const a = seq[k] - 1;
  return k === 0 ? { letter: "XYZ"[a], sub: "" } : { letter: "xyz"[a], sub: String(k) };
}

/** 83.4 -> "1:23.4" */
export const clock = (s) => {
  const t = Math.max(0, Math.round(s * 10) / 10), m = Math.floor(t / 60);
  return `${m}:${(t - m * 60).toFixed(1).padStart(4, "0")}`;
};
