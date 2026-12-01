import { describe, it, expect } from "vitest";
import { calibrateImportance, worthKeeping } from "./importance";

const rate = (
  type: Parameters<typeof calibrateImportance>[0]["type"],
  content: string,
  importance = 5,
) => calibrateImportance({ type, content, importance });

describe("calibrateImportance", () => {
  it("puts health first, whatever the type or the model said", () => {
    expect(rate("fact", "The player is allergic to cats.", 1)).toBe(5);
    expect(rate("preference", "The player avoids sugar because of diabetes.", 2)).toBe(5);
  });

  it("rates names and family at 4", () => {
    expect(rate("fact", "The player's name is Toni.")).toBe(4);
    expect(rate("fact", "The player has a brother named Daniel.")).toBe(4);
  });

  it("rates promises at 4 and events and preferences at 3", () => {
    expect(rate("promise", "The player promised to visit Lena on Friday.")).toBe(4);
    expect(rate("event", "The player's brother spent last summer in Aetheria.")).toBe(3);
    expect(rate("preference", "The player prefers working alone.")).toBe(3);
  });

  it("rates a job or an age at 3", () => {
    expect(rate("fact", "The player is a lifestyle and travel content creator.")).toBe(3);
    expect(rate("fact", "Toni is 26 years old.")).toBe(3);
  });

  it("rates a plain mood low and a fear high", () => {
    expect(rate("emotion", "The player feels defensive.")).toBe(2);
    expect(rate("emotion", "The blackouts scare the player.")).toBe(4);
  });

  it("caps temporary states at 2", () => {
    expect(rate("fact", "The player is new to Aetheria.")).toBe(2);
    expect(rate("fact", "The player is planning to meet Mira later.")).toBe(2);
  });

  it("never lets an unclassified fact reach 4 or 5", () => {
    expect(rate("fact", "The player likes the Glassline cafés.", 5)).toBe(3);
  });
});

describe("worthKeeping", () => {
  it("keeps 3 and above", () => {
    expect(worthKeeping(3)).toBe(true);
    expect(worthKeeping(2)).toBe(false);
  });
});
