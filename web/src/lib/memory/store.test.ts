import { describe, it, expect } from "vitest";
import { DUPLICATE_SCORE, filterNewMemories, isDuplicate } from "./store";

describe("isDuplicate", () => {
  it("is a duplicate at or above the threshold", () => {
    expect(isDuplicate(DUPLICATE_SCORE)).toBe(true);
    expect(isDuplicate(0.99)).toBe(true);
  });

  it("is not a duplicate below the threshold", () => {
    expect(isDuplicate(0.7)).toBe(false);
  });

  it("is not a duplicate when there is nothing to compare with", () => {
    expect(isDuplicate(undefined)).toBe(false);
    expect(isDuplicate(null)).toBe(false);
  });
});

describe("filterNewMemories", () => {
  it("drops a memory that repeats a stored one", () => {
    const { fresh, repeats } = filterNewMemories(
      ["Toni has a brother named Daniel"],
      [{ content: "The player's brother's name is Daniel." }],
    );
    expect(fresh).toEqual([]);
    expect(repeats).toHaveLength(1);
  });
  it("drops a repeat within the same batch, keeping the first", () => {
    const { fresh } = filterNewMemories(
      [],
      [
        { content: "The player is allergic to cats." },
        { content: "The player is allergic to cats." },
      ],
    );
    expect(fresh).toHaveLength(1);
  });
  it("keeps a different fact about the same person", () => {
    const { fresh } = filterNewMemories(
      ["The player has a brother named Daniel."],
      [{ content: "The player's brother Daniel is a nurse." }],
    );
    expect(fresh).toHaveLength(1);
  });
});
