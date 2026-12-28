/* Style names that clash. A page's own style file stays loaded after you leave the page, so its names must be its
   own. And a word used as a variant (.chap.soon) must not also be a block by itself (.soon). */
import fs from "node:fs";

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const OWN = {
  "pages/next.css": /^\.next-/,
  "pages/admin.css": /^\.rm(-|$)/,
  "pages/sky/sky.css": /^\.sky-/,
  "pages/film/film.css": /^\.fm-/,
  "components/strip.css": /^\.(strip|state)-/,
  "components/clip.css": /^\.clip(-|$)/,
};
let n = 0, bad = 0;
const ok = (yes, what) => { n++; if (!yes) { bad++; console.error("FAIL", what); } };

/* the selectors of a file, without the inside of :has(), :not() and the like, and without animation steps */
const selectors = (css) => [...css.replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, "").matchAll(/([^{}]+)\{/g)]
  .map((m) => m[1].trim()).filter((s) => !s.startsWith("@"))
  .flatMap((s) => s.replace(/:[\w-]+\((?:[^()]|\([^()]*\))*\)/g, "").split(",")).map((s) => s.trim());
const names = (s) => [...s.matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => `.${m[1]}`);

const files = ["index.css", ...Object.keys(OWN)];
const found = [...fs.readdirSync(new URL("../pages/", import.meta.url)).map((f) => `pages/${f}`), ...fs.readdirSync(new URL("../pages/sky/", import.meta.url)).map((f) => `pages/sky/${f}`), ...fs.readdirSync(new URL("../pages/film/", import.meta.url)).map((f) => `pages/film/${f}`), ...fs.readdirSync(new URL("../components/", import.meta.url)).map((f) => `components/${f}`)].filter((f) => f.endsWith(".css"));
ok(found.every((f) => OWN[f]), `every style file has its own names listed here: ${found.filter((f) => !OWN[f])}`);

for (const [f, own] of Object.entries(OWN)) {
  for (const s of selectors(read(f))) ok(s === "html" || own.test(names(s)[0] ?? ""), `${f}: "${s}" starts with another page's name`);
  ok(!selectors(read("index.css")).some((s) => own.test(names(s)[0] ?? "")), `index.css styles a name that belongs to ${f}`);
}

const all = files.flatMap((f) => selectors(read(f)));
const variants = new Set(all.flatMap((s) => [...s.matchAll(/(?:\.[\w-]+)+/g)].flatMap((m) => names(m[0]).slice(1))));
const blocks = new Set(all.map((s) => s.match(/^\.[a-zA-Z][\w-]*/)?.[0]).filter(Boolean));
for (const v of variants) ok(!blocks.has(v), `${v} is a variant of something and also a block by itself`);

console.log(`styles: ${n - bad} passed, ${bad} failed`);
if (bad) process.exit(1);
