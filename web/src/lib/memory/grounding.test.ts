import { describe, it, expect } from "vitest";
import { detailsIn, isGrounded, quoteInPlayerText, splitGrounded } from "./grounding";

const player = ["Hi I am Toni", "My brother Daniel is a nurse, and I\u2019m allergic to cats."];

describe("quoteInPlayerText", () => {
  it("finds a quote ignoring case and spacing", () => {
    expect(quoteInPlayerText("my  brother DANIEL is a nurse", player)).toBe(true);
  });
  it("ignores quotation marks around the quote", () => {
    expect(quoteInPlayerText('"My brother Daniel is a nurse"', player)).toBe(true);
  });
  it("treats curly and straight apostrophes the same", () => {
    expect(quoteInPlayerText("I'm allergic to cats", player)).toBe(true);
  });
  it("rejects words the player never wrote", () => {
    expect(quoteInPlayerText("I work as a travel creator", player)).toBe(false);
  });
  it("rejects a quote that is too short", () => {
    expect(quoteInPlayerText("a", player)).toBe(false);
  });
});

describe("detailsIn", () => {
  it("finds names and numbers but not pronouns or ordinary words", () => {
    expect(detailsIn("The player's brother Daniel is 26.")).toEqual(["Daniel", "26"]);
  });
});

describe("isGrounded", () => {
  it("accepts a memory with a real quote and real details", () => {
    expect(
      isGrounded(
        {
          content: "The player's brother Daniel is a nurse.",
          evidence: "My brother Daniel is a nurse",
        },
        player,
      ),
    ).toBe(true);
  });
  it("rejects an invented name even when the quote is real", () => {
    expect(
      isGrounded(
        { content: "The player knows a character named Mei.", evidence: "Hi I am Toni" },
        player,
      ),
    ).toBe(false);
  });
  it("rejects an invented number", () => {
    expect(isGrounded({ content: "Toni is 26 years old.", evidence: "Hi I am Toni" }, player)).toBe(
      false,
    );
  });
  it("rejects a quote that is not in the conversation", () => {
    expect(
      isGrounded({ content: "The player is a creator.", evidence: "I make travel videos" }, player),
    ).toBe(false);
  });
  it("lets a memory use a world name from the content", () => {
    const memory = {
      content: "The player's brother visited Aetheria.",
      evidence: "My brother Daniel is a nurse",
    };
    expect(isGrounded(memory, player)).toBe(false);
    expect(isGrounded(memory, player, new Set(["Aetheria"]))).toBe(true);
  });
});

describe("splitGrounded", () => {
  it("separates grounded memories from the rest", () => {
    const good = { content: "The player is allergic to cats.", evidence: "I'm allergic to cats" };
    const bad = { content: "Toni is 26 years old.", evidence: "Hi I am Toni" };
    expect(splitGrounded([good, bad], player)).toEqual({ grounded: [good], ungrounded: [bad] });
  });
});
