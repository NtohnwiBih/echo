import { describe, it, expect } from "vitest";
import { scoreExtraction, type Memory } from "./score";

const memory = (type: Memory["type"], content: string, importance = 3): Memory => ({
  type,
  content,
  importance,
  evidence: "quote",
});

const expectations = [
  { label: "nurse", type: "fact" as const, all: ["daniel", "nurse"] },
  { label: "allergy", type: "fact" as const, all: ["allerg", "cat"], minImportance: 4 },
  { label: "alone", all: [], any: ["alone", "partner"] },
];

describe("scoreExtraction", () => {
  it("finds a memory with the right type and every word", () => {
    const score = scoreExtraction(
      [memory("fact", "The player's brother Daniel is a nurse.")],
      expectations,
    );
    expect(score.found[0]).toEqual({ label: "nurse", ok: true });
  });

  it("needs every word", () => {
    expect(scoreExtraction([memory("fact", "Daniel is kind.")], expectations).found[0].ok).toBe(
      false,
    );
  });

  it("needs the right type", () => {
    expect(scoreExtraction([memory("event", "Daniel is a nurse.")], expectations).found[0].ok).toBe(
      false,
    );
  });

  it("needs the minimum importance", () => {
    const low = memory("fact", "The player is allergic to cats.", 3);
    const high = memory("fact", "The player is allergic to cats.", 4);
    expect(scoreExtraction([low], expectations).found[1].ok).toBe(false);
    expect(scoreExtraction([high], expectations).found[1].ok).toBe(true);
  });

  it("accepts any one of the any-words", () => {
    const score = scoreExtraction(
      [memory("preference", "The player prefers to work alone.")],
      expectations,
    );
    expect(score.found[2].ok).toBe(true);
  });

  it("flags a forbidden memory", () => {
    const forbidden = [{ label: "wrong job", all: ["daniel", "dock"], none: ["cousin"] }];
    const score = scoreExtraction(
      [memory("fact", "Daniel's brother works at the docks.")],
      [],
      forbidden,
    );
    expect(score.wrong).toEqual(["wrong job"]);
  });

  it("does not flag it when an excusing word is present", () => {
    const forbidden = [{ label: "wrong job", all: ["daniel", "dock"], none: ["cousin"] }];
    const score = scoreExtraction(
      [memory("fact", "The player's cousin, not Daniel, works at the docks.")],
      [],
      forbidden,
    );
    expect(score.wrong).toEqual([]);
  });

  it("counts memories that match no expectation", () => {
    const score = scoreExtraction(
      [
        memory("fact", "The player's brother Daniel is a nurse."),
        memory("fact", "The player likes rain."),
      ],
      expectations,
    );
    expect(score.unmatched).toBe(1);
  });

  it("flags too many memories", () => {
    expect(scoreExtraction([memory("fact", "x y z.")], [], [], 0).tooMany).toBe(true);
    expect(scoreExtraction([memory("fact", "x y z.")], []).tooMany).toBe(false);
  });
});
