import { describe, it, expect } from "vitest";
import { checkReply, hasFlags } from "./reply-check";

const allowed = {
  names: new Set(["Mira", "Aetheria", "Halcyon", "Terraces", "Glassline"]),
  numberWords: new Set(["seven"]),
};

describe("checkReply", () => {
  it("flags a place that is not in the content", () => {
    expect(checkReply("Try the nearby Azure Gardens, they are lovely.", allowed).names).toEqual([
      "Azure",
      "Gardens",
    ]);
  });

  it("does not flag names that are in the content", () => {
    expect(checkReply("Try the Halcyon Terraces at dawn.", allowed).names).toEqual([]);
  });

  it("lets the character repeat a name the player used", () => {
    const reply = "Your brother Daniel, huh?";
    expect(checkReply(reply, allowed, ["my brother Daniel spent the summer here"]).names).toEqual(
      [],
    );
  });

  it("flags a digit unless the player wrote it", () => {
    expect(checkReply("It is at 5th street.", allowed).numbers).toEqual(["5"]);
    expect(checkReply("Table 5 it is.", allowed, ["I booked table 5"]).numbers).toEqual([]);
  });

  it("flags a number word unless the content or the player used it", () => {
    expect(checkReply("I counted three guards.", allowed).numberWords).toEqual(["three"]);
    expect(checkReply("Seven members, yes.", allowed).numberWords).toEqual([]);
    expect(
      checkReply("I counted three guards.", allowed, ["there were three of them"]).numberWords,
    ).toEqual([]);
  });
});

describe("hasFlags", () => {
  it("is false for a clean reply and true when anything is flagged", () => {
    expect(hasFlags({ names: [], numbers: [], numberWords: [] })).toBe(false);
    expect(hasFlags({ names: ["Azure"], numbers: [], numberWords: [] })).toBe(true);
  });
});
