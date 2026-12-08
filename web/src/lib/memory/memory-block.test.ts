import { describe, it, expect } from "vitest";
import { buildMemoryBlock, HEALTH_CAUTION, NO_MEMORY_BLOCK } from "./memory-block";

describe("buildMemoryBlock", () => {
  it("says nothing is remembered when there are no memories", () => {
    expect(buildMemoryBlock([])).toBe(NO_MEMORY_BLOCK);
  });
  it("starts with the heading the shared rules refer to", () => {
    expect(
      buildMemoryBlock([{ content: "The player's name is Toni." }]).startsWith("What you remember"),
    ).toBe(true);
  });
  it("lists each memory as a bullet and tidies whitespace", () => {
    expect(buildMemoryBlock([{ content: "The player   has a\ncat allergy." }])).toContain(
      "- The player has a cat allergy.",
    );
  });
  it("tells the character not to claim more than it was given", () => {
    expect(buildMemoryBlock([{ content: "x" }])).toContain("Never claim to remember more");
  });
  it("adds a caution when one of the memories is about health", () => {
    expect(buildMemoryBlock([{ content: "The player has a cat allergy." }])).toContain(
      HEALTH_CAUTION,
    );
  });
  it("adds no caution otherwise", () => {
    expect(buildMemoryBlock([{ content: "The player's name is Toni." }])).not.toContain("health");
  });
});
