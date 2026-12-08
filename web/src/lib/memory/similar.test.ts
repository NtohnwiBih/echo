import { describe, it, expect } from "vitest";
import { isNearDuplicate } from "./similar";

describe("isNearDuplicate", () => {
  it("catches the same fact worded two ways", () => {
    expect(
      isNearDuplicate("Toni has a brother named Daniel", "The player's brother's name is Daniel."),
    ).toBe(true);
  });
  it("treats identical text as a duplicate", () => {
    expect(
      isNearDuplicate("The player is allergic to cats.", "The player is allergic to cats."),
    ).toBe(true);
  });
  it("keeps two different facts about the same person apart", () => {
    expect(
      isNearDuplicate(
        "The player has a brother named Daniel.",
        "The player's brother Daniel is a nurse.",
      ),
    ).toBe(false);
  });
  it("keeps unrelated memories apart", () => {
    expect(
      isNearDuplicate(
        "The player is looking for areas that are not pet-friendly.",
        "The player is exploring the city.",
      ),
    ).toBe(false);
  });
  it("is false when there is nothing to compare", () => {
    expect(isNearDuplicate("", "The player has a cat.")).toBe(false);
  });
});
