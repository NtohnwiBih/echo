import { describe, it, expect } from "vitest";
import { buildExtractionMessages } from "./extract-prompt";
import { extractedMemorySchema } from "./schema";

describe("extractedMemorySchema", () => {
  it("accepts a valid memory", () => {
    const result = extractedMemorySchema.safeParse({
      memories: [
        { type: "promise", content: "The player promised to visit Lena on Friday.", importance: 5 },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("rejects an unknown type", () => {
    expect(
      extractedMemorySchema.safeParse({
        memories: [{ type: "rumour", content: "Something odd happened.", importance: 3 }],
      }).success,
    ).toBe(false);
  });

  it("rejects an importance outside one to five", () => {
    expect(
      extractedMemorySchema.safeParse({
        memories: [{ type: "fact", content: "The player has a brother.", importance: 9 }],
      }).success,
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
