import { createContext, useContext } from "react";

/* Two palettes, one shape. CSS reads the same values as custom properties
   (set by ThemeProvider); Three.js and inline SVG read them from useTheme(). */

const shared = {
  // one color per representation, used in 3D, cards, tutorial and practice
  rep: null,
  axis: null,
};

/* The bar with the name and the menu: dark navy. At night the page is dark too, so there the bar is
   lifted enough to stand apart from it. index.css and index.html hold the same values for the first paint. */
const HEADER = { onNav: "#FFFFFF", navDim: "#D5DEEF", navEdge: "#91A5CB", navMark: "#FFC53D" };
const HEADER_DAY = { ...HEADER, nav: "#152546", navLine: "#2D3F63" };
const HEADER_NIGHT = { ...HEADER, nav: "#273655", navLine: "#405171" };

export const DARK = {
  ...shared,
  mode: "dark",
  bg: "#0D1322",
  bg2: "#111A2E",
  card: "#16203A",
  cardHi: "#1E2A48",
  line: "#2A3858",
  text: "#EEF2FA",
  dim: "#A6B1CB",
  faint: "#8A99BA",
  edge: "#6878A0", // outline of anything you can type in or press: 3:1 or better
  scene: "#0A1020",
  sceneEdge: "#16213B",
  // the main action on a page is ink, so amber only ever means the single-axis rotation
  primary: "#EEF2FA",
  onPrimary: "#0D1322",
  brand: "#FFC53D", brandInk: "#FFC53D", // for shapes and big type; for small text
  ...HEADER_NIGHT,
  badgeInk: "#12121A", // text on a representation's color
  axis: ["#FF6B6B", "#4ADE80", "#5FA8FF"],
  // intermediate frames (x1, y2…) get their own set so they never read as the body axes
  inter: ["#FDBA74", "#BEF264", "#7DD3FC"],
  rep: { dcm: "#B197FC", euler: "#3BD5F0", sar: "#FFC53D", quat: "#F783C6" },
  onAxis: ["#0D1322", "#0D1322", "#0D1322"],
  inertial: "#8C97B5",
  craft: { bus: 0xd9a441, foil: 0xb07d22, panel: 0x2852a8, frame: 0xc9d2e3, dish: 0xeef2f8 },
};

export const LIGHT = {
  ...shared,
  mode: "light",
  bg: "#FBF8F2",
  bg2: "#F5F0E7",
  card: "#FFFFFF",
  cardHi: "#F6F1E8",
  line: "#E7DFD2",
  text: "#1B2133",
  dim: "#566079",
  faint: "#5F667A",
  edge: "#8C8474",
  scene: "#EEF2F9",
  sceneEdge: "#DCE3EF",
  primary: "#1B2133",
  onPrimary: "#FFFFFF",
  brand: "#AD7400", brandInk: "#855904",
  ...HEADER_DAY,
  // every color below reads as text (4.5:1) on white, on the page and on a light tint of itself
  badgeInk: "#FFFFFF",
  axis: ["#BD1A2C", "#02713C", "#1A59D3"],
  inter: ["#9C4C01", "#506B02", "#046A8C"],
  rep: { dcm: "#6A41DF", euler: "#046B7F", sar: "#8A5801", quat: "#B90768" },
  onAxis: ["#FFFFFF", "#FFFFFF", "#FFFFFF"],
  inertial: "#626B80",
  craft: { bus: 0xd8a23a, foil: 0xa8741c, panel: 0x2852a8, frame: 0xb9c3d6, dish: 0xffffff },
};

export const THEMES = { dark: DARK, light: LIGHT };
export const THEME_KEY = "attitude-bench:theme";

/** Older builds stored one of four palette names. Map them onto the two left. */
export const LEGACY = { obsidian: "dark", slate: "dark", daylight: "light", sepia: "light" };

export const ThemeContext = createContext({ mode: "dark", T: DARK, toggle: () => {} });

/** Token object for the active theme. */
export function useTheme() {
  return useContext(ThemeContext).T;
}

/** Mode + toggle + tokens. */
export function useThemeControls() {
  return useContext(ThemeContext);
}

export const AXIS_NAME = ["x", "y", "z"];

/** Representation metadata, in the order the course teaches them. */
export const REPS = [
  { key: "dcm", name: "DCM", symbol: "[Q]", long: "Direction cosine matrix", count: 9 },
  { key: "euler", name: "Euler angles", symbol: "α β γ", long: "Euler angles", count: 3 },
  { key: "sar", name: "SAR", symbol: "û, θ", long: "Single-axis rotation", count: 4 },
  { key: "quat", name: "Quaternion", symbol: "q", long: "Quaternion", count: 4 },
];

/** Step 1 of a sequence turns about an inertial axis (axis colors); steps 2 and 3 about intermediate ones. */
export function stepColor(T, seq, k) {
  const a = seq[k] - 1;
  return k === 0 ? T.axis[a] : T.inter[a];
}
