import { describe, it, expect } from "vitest";
import { describeSource, groupByCharacter, memoryContentSchema, type MemoryView } from "./manage";

const view = (over: Partial<MemoryView>): MemoryView => ({
  id: "1",
  characterSlug: "mira",
  characterName: "Mira",
  type: "fact",
  content: "The player has a cat allergy.",
  importance: 5,
  source: null,
  editedByPlayer: false,
  createdAt: new Date(0),
  ...over,
});

describe("memoryContentSchema", () => {
  it("tidies whitespace", () => {
    expect(memoryContentSchema.parse("  I   like\n tea  ")).toBe("I like tea");
  });
  it("rejects text that is too short, ignoring spaces", () => {
    expect(memoryContentSchema.safeParse("  hi  ").success).toBe(false);
  });
  it("rejects text over 200 characters", () => {
    expect(memoryContentSchema.safeParse("a".repeat(201)).success).toBe(false);
    expect(memoryContentSchema.safeParse("a".repeat(200)).success).toBe(true);
  });
  it("explains the problem in plain words", () => {
    const result = memoryContentSchema.safeParse("hi");
    expect(result.success ? "" : result.error.issues[0].message).toContain("few words");
  });
});

describe("groupByCharacter", () => {
  it("groups by character and sorts the groups by name", () => {
    const groups = groupByCharacter([
      view({ id: "1", characterSlug: "mira", characterName: "Mira" }),
      view({ id: "2", characterSlug: "elyra", characterName: "Elyra" }),
      view({ id: "3", characterSlug: "mira", characterName: "Mira" }),
    ]);
    expect(groups.map((g) => g.name)).toEqual(["Elyra", "Mira"]);
    expect(groups[1].memories.map((m) => m.id)).toEqual(["1", "3"]);
  });
  it("returns nothing for no memories", () => {
    expect(groupByCharacter([])).toEqual([]);
  });
});

describe("describeSource", () => {
  it("says when the player edited it", () => {
    expect(describeSource({ source: "old words", editedByPlayer: true })).toBe("Edited by you");
  });
  it("quotes the message it came from", () => {
    expect(describeSource({ source: "I have a cat allergy", editedByPlayer: false })).toBe(
      "You said: \u201CI have a cat allergy\u201D",
    );
  });
  it("shortens a long source", () => {
    expect(describeSource({ source: "x".repeat(300), editedByPlayer: false }).length).toBeLessThan(
      160,
    );
  });
  it("falls back when there is no source", () => {
    expect(describeSource({ source: null, editedByPlayer: false })).toBe("From your conversation");
  });
});
