/** Lettering for a film. None of it is loaded until it's picked. All of it is under the SIL Open Font License. */
export const LETTERS = [
  { id: "cockpit", name: "Cockpit", from: "Drawn for Airbus cockpit screens", display: "B612", text: "B612", mono: "'B612 Mono'", load: () => Promise.all([import("@fontsource/b612/400.css"), import("@fontsource/b612/700.css"), import("@fontsource/b612-mono/400.css")]) },
  { id: "drawing", name: "Drawing", from: "The German standard for signs and technical drawings", display: "DINish", text: "DINish", mono: "DINish", load: () => Promise.all([import("@fontsource/dinish/400.css"), import("@fontsource/dinish/700.css")]) },
  { id: "apollo", name: "Apollo", from: "After Futura, the lettering on the plaque Apollo 11 left on the Moon", display: "Jost", text: "Jost", mono: "Jost", load: () => Promise.all([import("@fontsource/jost/400.css"), import("@fontsource/jost/500.css"), import("@fontsource/jost/700.css")]) },
  { id: "control", name: "Control room", from: "Wide and square, like a 1960s console", display: "Michroma", text: "'Titillium Web'", mono: "'Share Tech Mono'", small: 0.8, load: () => Promise.all([import("@fontsource/michroma/400.css"), import("@fontsource/titillium-web/400.css"), import("@fontsource/titillium-web/600.css"), import("@fontsource/share-tech-mono/400.css")]) },
  { id: "book", name: "Textbook", from: "Made for setting science and maths", display: "'STIX Two Text'", text: "'STIX Two Text'", mono: "'STIX Two Text'", load: () => Promise.all([import("@fontsource/stix-two-text/400.css"), import("@fontsource/stix-two-text/500.css"), import("@fontsource/stix-two-text/700.css")]) },
  { id: "site", name: "Site", from: "The same as the rest of Attitude Bench", display: "'Bricolage Grotesque Variable'", text: "'DM Sans Variable'", mono: "'DM Mono'", load: () => Promise.resolve() },
];
/** Fetch the files, then make sure the canvas can draw with them. */
export async function loadLetters(id) {
  const L = LETTERS.find((l) => l.id === id) || LETTERS[0]; await L.load();
  await Promise.all([...new Set([L.display, L.text, L.mono])].flatMap((f) => [400, 500, 650, 700].map((w) => document.fonts.load(`${w} 24px ${f}`, "Aa0°").catch(() => null))));
  return L;
}
