import { describe, it, expect } from "vitest";
import { DUPLICATE_SCORE, isDuplicate } from "./store";

describe("isDuplicate", () => {
  it("is a duplicate at or above the threshold", () => {
    expect(isDuplicate(DUPLICATE_SCORE)).toBe(true);
    expect(isDuplicate(0.99)).toBe(true);
  });

  it("is not a duplicate below the threshold", () => {
    expect(isDuplicate(0.7)).toBe(false);
  });

  it("is not a duplicate when there is nothing to compare with", () => {
    expect(isDuplicate(undefined)).toBe(false);
    expect(isDuplicate(null)).toBe(false);
  });
});
