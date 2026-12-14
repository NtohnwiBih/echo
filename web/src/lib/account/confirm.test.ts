import { describe, it, expect } from "vitest";
import { matchesConfirmation } from "./confirm";

describe("matchesConfirmation", () => {
  it("matches the exact words", () => {
    expect(matchesConfirmation("toni_01", "toni_01")).toBe(true);
  });
  it("ignores capitals and spaces around the words", () => {
    expect(matchesConfirmation("  Toni_01 ", "toni_01")).toBe(true);
  });
  it("does not match different words or an empty answer", () => {
    expect(matchesConfirmation("toni", "toni_01")).toBe(false);
    expect(matchesConfirmation("", "toni_01")).toBe(false);
  });
  it("never matches when there is nothing to match against", () => {
    expect(matchesConfirmation("", "")).toBe(false);
  });
});
