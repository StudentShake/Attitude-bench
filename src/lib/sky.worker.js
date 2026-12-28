/** The slow parts of the Sky page, off the main thread so the page never freezes: drawing the practice photo and finding stars. */
import { asSeen, findStars, solveAttitude } from "./startracker.js";
import { takePhoto, toGrey } from "./skyphoto.js";
import { readOrbits } from "./satellites.js";

self.onmessage = ({ data: m }) => {
  try {
    if (m.job === "photo") {
      const p = takePhoto({ ...m.photo, stars: m.stars, sats: readOrbits(m.orbits).sats });
      const truth = { ...p.truth, sats: p.truth.sats.map((s) => s.id) };
      self.postMessage({ id: m.id, done: { w: p.w, h: p.h, data: p.data, truth } }, [p.data.buffer]);
    }
    if (m.job === "solve") {
      const { spots, count, sky, noise } = findStars(toGrey(m.data, m.w, m.h), m.w, m.h);
      self.postMessage({ id: m.id, spots, count });
      const cat = asSeen(m.stars, m.ms), say = (part) => self.postMessage({ id: m.id, tried: part });
      let answer = solveAttitude(spots, m.w, m.h, cat, { f: m.f, onTry: say });
      if (!answer.ok && m.f && spots.length > 5) answer = solveAttitude(spots, m.w, m.h, cat, { onTry: say }); // a cropped photo isn't the lens it says it is
      self.postMessage({ id: m.id, done: { spots, count, sky, noise, ...answer } });
    }
  } catch (e) {
    self.postMessage({ id: m.id, error: String(e?.message || e) });
  }
};
