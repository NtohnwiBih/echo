import { describe, it, expect } from "vitest";
import { buildVerifyMessages, verdictSchema } from "./verify";

describe("buildVerifyMessages", () => {
  it("shows the model the quote and the memory", () => {
    const messages = buildVerifyMessages({
      quote: "girl chill",
      memory: "The player feels annoyed.",
    });
    expect(messages[1].content).toContain("Player's words: girl chill");
    expect(messages[1].content).toContain("Memory: The player feels annoyed.");
  });

  it("adds earlier messages only when there are some", () => {
    const without = buildVerifyMessages({ quote: "q", memory: "m" })[1].content;
    const withContext = buildVerifyMessages({
      quote: "q",
      memory: "m",
      context: ["My brother is Daniel"],
    })[1].content;
    expect(without).not.toContain("Earlier messages");
    expect(withContext).toContain("- My brother is Daniel");
  });
});

describe("verdictSchema", () => {
  it("accepts a boolean verdict and nothing else", () => {
    expect(verdictSchema.safeParse({ supported: true }).success).toBe(true);
    expect(verdictSchema.safeParse({ supported: "yes" }).success).toBe(false);
  });
});
