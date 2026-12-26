export type Chapter = { id: string; lines: string[]; seconds: number };
export type Person = { slug: "mira" | "kael" | "elyra"; name: string; line: string; image: string };

// Timings for a line inside a chapter, shared by the component and its tests.
export const LINE_START = 0.5; // seconds before the first line appears
export const LINE_GAP = 1.5; // seconds between lines
export const FADE_IN = 1.2; // must match the opening-line animation in globals.css
export const FADE_OUT = 1; // seconds before the chapter ends that the lines fade

/** Only things the world content says: the six districts, the Nine Days, the Consortium and the Grid, the Council, the Glassline. */
export const CHAPTERS: Chapter[] = [
  { id: "city", lines: ["Aetheria.", "Six districts. One grid."], seconds: 6 },
  {
    id: "dark",
    lines: ["Once, the power failed.", "The city still calls it the Nine Days."],
    seconds: 8,
  },
  {
    id: "grid",
    lines: [
      "Now the Meridian Grid keeps the lights on.",
      "The Corporate Consortium runs it, under a contract from the Council.",
    ],
    seconds: 9,
  },
  {
    id: "council",
    lines: ["Seven members. No leader.", "A chair that rotates, and a name nobody publishes."],
    seconds: 8,
  },
  {
    id: "you",
    lines: ["Rain on neon. Trains on the Glassline.", "And some people who might talk to you."],
    seconds: 8,
  },
];

export const PEOPLE: Person[] = [
  {
    slug: "mira",
    name: "Mira",
    line: "Internal Affairs. Careful with every word.",
    image: "/images/char-mira.jpg",
  },
  {
    slug: "kael",
    name: "Kael",
    line: "Runs a repair stall in District Nine.",
    image: "/images/char-kael.jpg",
  },
  {
    slug: "elyra",
    name: "Elyra",
    line: "A journalist who trades in stories.",
    image: "/images/char-elyra.jpg",
  },
];

/** The step after this one. After the last chapter comes the choice screen, and it stays there. */
export function nextStep(step: number): number {
  return Math.min(step + 1, CHAPTERS.length);
}

export function isChoice(step: number): boolean {
  return step >= CHAPTERS.length;
}

export function totalSeconds(): number {
  return CHAPTERS.reduce((sum, chapter) => sum + chapter.seconds, 0);
}
