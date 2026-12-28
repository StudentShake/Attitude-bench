/**
 * readNumber.js: read what people type into a number box.
 *
 * Accepts plain numbers and the short expressions that show up in homework:
 * 1/2, sqrt(3)/2, √2/2, pi/6, cos(30), 2^-1. Trig takes degrees. A single
 * comma is read as a decimal point. Anything else is refused with a message,
 * so a box never keeps a different number from the one that was typed.
 */

const FN = {
  sqrt: Math.sqrt,
  sin: (d) => Math.sin((d * Math.PI) / 180),
  cos: (d) => Math.cos((d * Math.PI) / 180),
  tan: (d) => Math.tan((d * Math.PI) / 180),
};

const no = (message) => ({ ok: false, message });

export function readNumber(input) {
  let text = String(input ?? "").trim().toLowerCase();
  if (!text) return no("Type a number.");
  text = text.replace(/[−–]/g, "-").replace(/×|·/g, "*").replace(/÷/g, "/").replace(/π/g, "pi").replace(/√/g, "sqrt ").replace(/°/g, "");
  if (/^[^,]*\d,\d[^,]*$|^,\d+$/.test(text) && !text.includes(".")) text = text.replace(",", ".");

  const tokens = [];
  const re = /\s*(?:(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?)|(sqrt|sin|cos|tan|pi)|([-+*/^()]))/y;
  let i = 0;
  while (i < text.length) {
    re.lastIndex = i;
    const m = re.exec(text);
    if (!m) {
      if (!text.slice(i).trim()) break;
      return no("That isn't a number. Try 0.5, 1/2 or sqrt(2)/2.");
    }
    tokens.push(m[1] !== undefined ? { n: parseFloat(m[1]) } : { t: m[2] || m[3] });
    i = re.lastIndex;
  }

  let p = 0;
  const peek = () => tokens[p] && tokens[p].t;
  const bad = () => { throw new Error("syntax"); };

  function sum() {
    let v = product();
    while (peek() === "+" || peek() === "-") v = tokens[p++].t === "+" ? v + product() : v - product();
    return v;
  }
  function product() {
    let v = signed();
    for (;;) {
      if (peek() === "*") { p++; v *= signed(); }
      else if (peek() === "/") { p++; v /= signed(); }
      else if (peek() && (peek() in FN || peek() === "pi" || peek() === "(")) v *= power(); // 2sqrt(3)
      else return v;
    }
  }
  function signed() {
    if (peek() === "-") { p++; return -signed(); }
    if (peek() === "+") { p++; return signed(); }
    return power();
  }
  function power() {
    const v = atom();
    if (peek() === "^") { p++; return Math.pow(v, signed()); }
    return v;
  }
  function atom() {
    const k = tokens[p++];
    if (!k) bad();
    if (k.n !== undefined) return k.n;
    if (k.t === "pi") return Math.PI;
    if (k.t in FN) return FN[k.t](atom());
    if (k.t === "(") {
      const v = sum();
      if (!tokens[p] || tokens[p++].t !== ")") bad();
      return v;
    }
    return bad();
  }

  try {
    const value = sum();
    if (p !== tokens.length) return no("That reads as two numbers. Type one value.");
    if (!isFinite(value)) return no("That works out to something that isn't a finite number.");
    return { ok: true, value };
  } catch {
    return no("Something is missing. Check the parentheses and signs.");
  }
}

/** Shorthand for places that only need the value: NaN when it can't be read. */
export const toNumber = (input) => { const r = readNumber(input); return r.ok ? r.value : NaN; };
