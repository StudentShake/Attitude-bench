/**
 * examples.js: plans to open and take apart. Each one makes a single point.
 * Attitudes are 3-2-1 angles in degrees, relative to the inertial frame.
 */
import { canonicalQuat, dcmToQuat } from "./attitude.js";
import { EAToQ } from "./course.js";
import { makeScene } from "./scenes.js";

const at = (a, b, g) => canonicalQuat(dcmToQuat(EAToQ(a, b, g, [3, 2, 1])));
const s = (name, to, seconds, path = "single", timing = "smooth") => ({ name, to, seconds, path, timing });

const LIST = [
  {
    key: "imaging", label: "Imaging pass", about: "Turn to a target, hold for the photo, then point the antenna home.",
    maxRate: 10, start: at(0, 0, 0),
    scenes: [s("Turn to the target", at(70, 35, 0), 16), s("Photo", at(70, 35, 0), 6), s("Point the antenna home", at(-60, 20, 30), 28)],
  },
  {
    key: "paths", label: "Two paths, one target", about: "The same change of attitude as one turn, then as three. The three turns add up to more degrees.",
    maxRate: 0, start: at(0, 0, 0),
    scenes: [s("One turn", at(90, 40, 60), 10), s("Go back", at(0, 0, 0), 8), s("Three turns", at(90, 40, 60), 10, "sequence")],
  },
  {
    key: "limit", label: "Over the rate limit", about: "The second scene asks for more than the spacecraft can do. Select it to see the fix.",
    maxRate: 5, start: at(20, 0, 0),
    scenes: [s("Small correction", at(35, 10, 0), 12), s("Too fast", at(140, -30, 20), 14), s("Settle", at(140, -30, 20), 5)],
  },
];

export const EXAMPLES = LIST.map(({ key, label, about }) => ({ key, label, about }));

export function examplePlan(key) {
  const e = LIST.find((x) => x.key === key) || LIST[0];
  return { name: e.label, maxRate: e.maxRate || null, start: e.start, scenes: e.scenes.map((x) => makeScene(x.to, x)) };
}
