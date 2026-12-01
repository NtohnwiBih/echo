import { describe, it, expect } from "vitest";
import { buildExtractionMessages } from "./extract-prompt";
import { extractedMemorySchema } from "./schema";

describe("extractedMemorySchema", () => {
  const valid = {
    type: "promise",
    content: "The player promised to visit Lena on Friday.",
    importance: 5,
    evidence: "I promised my sister Lena I'd visit her on Friday",
  };

  it("accepts a valid memory", () => {
    expect(extractedMemorySchema.safeParse({ memories: [valid] }).success).toBe(true);
  });

  it("rejects a memory with no evidence", () => {
    expect(
      extractedMemorySchema.safeParse({ memories: [{ ...valid, evidence: undefined }] }).success,
    ).toBe(false);
  });

  it("rejects an unknown type", () => {
    expect(
      extractedMemorySchema.safeParse({ memories: [{ ...valid, type: "rumour" }] }).success,
    ).toBe(false);
  });

  it("rejects an importance outside one to five", () => {
    expect(
      extractedMemorySchema.safeParse({ memories: [{ ...valid, importance: 9 }] }).success,
    ).toBe(false);
  });

  it("accepts an empty list", () => {
    expect(extractedMemorySchema.safeParse({ memories: [] }).success).toBe(true);
  });
});

describe("buildExtractionMessages", () => {
  const messages = buildExtractionMessages({
    characterName: "Mira",
    transcript: [
      { speaker: "player", text: "My brother is a nurse." },
      { speaker: "character", text: "Noted." },
    ],
  });

  it("names the character in the rules", () => {
    expect(messages[0].content).toContain("Never store things Mira said");
  });

  it("labels each line of the conversation with its speaker", () => {
    expect(messages[1].content).toContain("Player: My brother is a nurse.");
    expect(messages[1].content).toContain("Mira: Noted.");
  });
});
