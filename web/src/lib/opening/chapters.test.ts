import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";
import { loadAllowed } from "@/lib/content/allowed";
import { checkReply, hasFlags } from "@/lib/evals/reply-check";
import {
  CHAPTERS,
  FADE_IN,
  FADE_OUT,
  LINE_GAP,
  LINE_START,
  PEOPLE,
  isChoice,
  nextStep,
  totalSeconds,
} from "./chapters";

const words = (line: string) => line.trim().split(/\s+/).length;

describe("steps", () => {
  it("moves forward one chapter at a time and stops at the choice screen", () => {
    expect(nextStep(0)).toBe(1);
    expect(nextStep(CHAPTERS.length - 1)).toBe(CHAPTERS.length);
    expect(nextStep(CHAPTERS.length)).toBe(CHAPTERS.length);
  });
  it("shows the choice only after the last chapter", () => {
    expect(isChoice(CHAPTERS.length - 1)).toBe(false);
    expect(isChoice(CHAPTERS.length)).toBe(true);
  });
});

describe("the chapters", () => {
  it("last between 25 and 45 seconds in all", () => {
    expect(totalSeconds()).toBeGreaterThanOrEqual(25);
    expect(totalSeconds()).toBeLessThanOrEqual(45);
  });
  it("have one to three short lines", () => {
    for (const chapter of CHAPTERS) {
      expect(chapter.lines.length).toBeGreaterThanOrEqual(1);
      expect(chapter.lines.length).toBeLessThanOrEqual(3);
      for (const line of chapter.lines) expect(line.length, line).toBeLessThanOrEqual(80);
    }
  });
  it("leave every line on screen long enough to read at three words a second", () => {
    for (const chapter of CHAPTERS) {
      chapter.lines.forEach((line, index) => {
        const fullyVisible = LINE_START + index * LINE_GAP + FADE_IN;
        const visibleFor = chapter.seconds - FADE_OUT - fullyVisible;
        expect(visibleFor, `${chapter.id}: ${line}`).toBeGreaterThanOrEqual(words(line) / 3);
      });
    }
  });
});

describe("the people", () => {
  it("are the three characters, each with a portrait file that exists", () => {
    expect(PEOPLE.map((person) => person.slug)).toEqual(["mira", "kael", "elyra"]);
    for (const person of PEOPLE) {
      expect(existsSync(resolve("public", person.image.slice(1))), person.image).toBe(true);
    }
  });
});

describe("the words", () => {
  it("say nothing the world content does not say", async () => {
    const allowed = await loadAllowed(resolve("content"));
    const lines = [
      ...CHAPTERS.flatMap((chapter) => chapter.lines),
      ...PEOPLE.map((person) => person.line),
    ];
    for (const line of lines) {
      const flags = checkReply(line, allowed);
      expect(hasFlags(flags), `${line} -> ${JSON.stringify(flags)}`).toBe(false);
    }
  });
});
