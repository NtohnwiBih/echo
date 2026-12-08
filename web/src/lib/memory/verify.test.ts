import { describe, it, expect } from "vitest";
import { buildVerifyMessages, verdictSchema } from "./verify";

describe("buildVerifyMessages", () => {
  it("shows the model the excerpt and the memory", () => {
    const messages = buildVerifyMessages({
      excerpt: "Player said: girl chill",
      memory: "The player feels annoyed.",
    });
    expect(messages[1].content).toContain("Conversation excerpt:\nPlayer said: girl chill");
    expect(messages[1].content).toContain("Memory: The player feels annoyed.");
  });

  it("tells the model the character's lines are context only", () => {
    expect(buildVerifyMessages({ excerpt: "x", memory: "y" })[0].content).toContain("context only");
  });
});

describe("verdictSchema", () => {
  it("accepts a boolean verdict and nothing else", () => {
    expect(verdictSchema.safeParse({ supported: true }).success).toBe(true);
    expect(verdictSchema.safeParse({ supported: "yes" }).success).toBe(false);
  });
});

describe("buildVerifyMessages with a custom prompt", () => {
  it("uses the prompt it is given", () => {
    expect(buildVerifyMessages({ excerpt: "x", memory: "y", prompt: "CUSTOM" })[0].content).toBe(
      "CUSTOM",
    );
  });
});
