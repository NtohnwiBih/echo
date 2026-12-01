import { describe, it, expect } from "vitest";
import { cohensKappa, percentAgreement } from "./agreement";

describe("percentAgreement", () => {
  it("is the share of matching labels", () => {
    expect(percentAgreement(["y", "y", "n", "n"], ["y", "n", "n", "n"])).toBe(0.75);
  });
  it("rejects lists of different length", () => {
    expect(() => percentAgreement(["y"], ["y", "n"])).toThrow("differ in length");
  });
});

describe("cohensKappa", () => {
  it("is 1 for perfect agreement", () => {
    expect(cohensKappa(["y", "n", "y"], ["y", "n", "y"])).toBe(1);
  });
  it("is 0.5 for a known example", () => {
    expect(cohensKappa(["y", "y", "n", "n"], ["y", "n", "n", "n"])).toBeCloseTo(0.5);
  });
  it("is 0 when agreement is no better than chance", () => {
    expect(cohensKappa(["y", "n", "y", "n"], ["y", "y", "n", "n"])).toBeCloseTo(0);
  });
});
