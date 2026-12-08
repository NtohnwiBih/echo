import { describe, it, expect } from "vitest";
import { selectEvidence } from "./evidence";
import type { TranscriptLine } from "./extract-prompt";

const transcript: TranscriptLine[] = [
  {
    speaker: "player",
    text: "Hey Mira. My brother Daniel finally got out of the hospital yesterday.",
  },
  { speaker: "character", text: "You said he works at the docks, right?" },
  { speaker: "player", text: "No, that's my cousin. Daniel is a nurse." },
  { speaker: "character", text: "Noted." },
  { speaker: "player", text: "I am allergic to cats." },
];

describe("selectEvidence", () => {
  it("includes the character's line before a correction", () => {
    expect(selectEvidence("The player's cousin works at the docks.", transcript, "Mira")).toBe(
      "Mira said: You said he works at the docks, right?\nPlayer said: No, that's my cousin. Daniel is a nurse.",
    );
  });

  it("matches word forms: allergy and allergic, cat and cats", () => {
    expect(selectEvidence("The player has a cat allergy.", transcript, "Mira")).toContain(
      "Player said: I am allergic to cats.",
    );
  });

  it("returns nothing when no player message mentions the memory", () => {
    expect(selectEvidence("The player owns a boat.", transcript, "Mira")).toBe("");
  });

  it("does not use the character's own words as evidence", () => {
    expect(selectEvidence("The player works at the docks.", transcript, "Mira")).not.toContain(
      "Player said: You said",
    );
  });

  it("respects the maximum number of player messages", () => {
    const found = selectEvidence("The player's brother Daniel is a nurse.", transcript, "Mira", 1);
    expect(found.split("\n").filter((line) => line.startsWith("Player said:"))).toHaveLength(1);
  });
});
