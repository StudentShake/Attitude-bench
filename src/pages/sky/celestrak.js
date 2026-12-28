/* Orbits from CelesTrak, asked for only when you press the button. Its rules: CSV,
   and one download every two hours. So an answer is kept in this browser and reused. */
export const GROUPS = [["visual", "The 150 or so brightest"], ["stations", "Space stations"], ["gps-ops", "GPS"], ["last-30-days", "Launched this month"], ["active", "Everything that works (several MB)"]];
const KEEP = 2 * 3600 * 1000;
const address = (group) => `https://celestrak.org/NORAD/elements/gp.php?GROUP=${group}&FORMAT=csv`;

const shelf = async () => { try { return await caches.open("attitude-bench-orbits"); } catch { return null; } };

/** @returns { text, at } or throws with a message to show */
export async function fetchOrbits(group) {
  const url = address(group), box = await shelf(), had = box && await box.match(url).catch(() => null), at = had ? Number(had.headers.get("x-at")) : 0;
  if (had && Date.now() - at < KEEP) return { text: await had.text(), at };
  let r;
  try { r = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer" }); } catch { throw new Error("CelesTrak didn't answer. Check your connection, or open a file you've downloaded."); }
  const text = await r.text();
  if (!r.ok || !/MEAN_MOTION/.test(text.slice(0, 400))) {
    if (had) return { text: await had.text(), at };
    throw new Error(r.status === 403 ? "CelesTrak allows one download every two hours from each address, and this one has had its turn. Try later, or open a file." : "CelesTrak sent something that isn't orbits. Try again later, or open a file.");
  }
  const now = Date.now();
  if (box) box.put(url, new Response(text, { headers: { "x-at": String(now), "content-type": "text/csv" } })).catch(() => {});
  return { text, at: now };
}
