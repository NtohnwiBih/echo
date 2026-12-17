import { describe, it, expect } from "vitest";
import {
  contentWords,
  detailsIn,
  findSource,
  groundingProblem,
  isGrounded,
  splitGrounded,
} from "./grounding";

const player = [
  "Hi I am Toni",
  "My brother Daniel is a nurse, and I\u2019m allergic to cats. I arrived at 8:00 am.",
];

describe("detailsIn", () => {
  it("finds numbers and names but not pronouns or ordinary words", () => {
    expect(detailsIn("The player's brother Daniel is 26.")).toEqual(["26", "Daniel"]);
  });
  it("keeps the colon in a time", () => {
    expect(detailsIn("The player arrived at 8:00 am.")).toEqual(["8:00"]);
  });
});

describe("isGrounded", () => {
  it("accepts a memory whose details the player said", () => {
    expect(isGrounded({ content: "The player's brother Daniel is a nurse." }, player)).toBe(true);
  });
  it("accepts a time the player wrote", () => {
    expect(isGrounded({ content: "The player arrived at 8:00 am." }, player)).toBe(true);
  });
  it("rejects an invented name", () => {
    expect(isGrounded({ content: "The player knows a character named Mei." }, player)).toBe(false);
  });
  it("rejects an invented number", () => {
    expect(isGrounded({ content: "Toni is 26 years old." }, player)).toBe(false);
  });
  it("lets a memory use a world name from the content", () => {
    const memory = { content: "The player's brother visited Aetheria." };
    expect(isGrounded(memory, player)).toBe(false);
    expect(isGrounded(memory, player, new Set(["Aetheria"]))).toBe(true);
  });
  it("does not count a name that only appears inside another word", () => {
    expect(isGrounded({ content: "The player's name is Toni." }, ["I am going out tonight"])).toBe(
      false,
    );
  });
  it("counts a name followed by an apostrophe", () => {
    expect(isGrounded({ content: "The player's name is Toni." }, ["Toni's here"])).toBe(true);
  });
});

describe("groundingProblem", () => {
  it("says what the player never said", () => {
    expect(groundingProblem({ content: "Toni is 26 years old." }, player)).toContain(
      "never said: 26",
    );
    expect(groundingProblem({ content: "The player has a cat." }, player)).toBeNull();
  });
});

describe("splitGrounded", () => {
  it("separates grounded memories from the rest", () => {
    const good = { content: "The player is allergic to cats." };
    const bad = { content: "Toni is 26 years old." };
    expect(splitGrounded([good, bad], player)).toEqual({ grounded: [good], ungrounded: [bad] });
  });
});

describe("findSource", () => {
  it("returns the message that shares the most words with the memory", () => {
    expect(
      findSource("The player has a cat allergy.", ["Hi I am Toni", "I have a cat allergy"]),
    ).toBe("I have a cat allergy");
  });
  it("returns null when nothing matches", () => {
    expect(findSource("The player likes tea.", ["Hi I am Toni"])).toBeNull();
  });
  it("does not count filler words", () => {
    expect(findSource("The player has the", ["the and that"])).toBeNull();
  });
});

describe("contentWord", () => {
  it("matches word forms", () => {
    expect(contentWords("allergic cats")).toEqual(contentWords("allergy cat"));
  });
});
