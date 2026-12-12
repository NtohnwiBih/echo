import { describe, it, expect } from "vitest";
import { ageOn, checkBirthDate, suggestAlias, validateAlias } from "./profile-rules";

describe("validateAlias", () => {
  it("accepts letters, numbers and underscores", () => {
    expect(validateAlias("toni_01")).toBeNull();
  });
  it("ignores spaces around it", () => {
    expect(validateAlias("  toni  ")).toBeNull();
  });
  it("rejects one that is too short or too long", () => {
    expect(validateAlias("ab")).toContain("3 to 20");
    expect(validateAlias("a".repeat(21))).toContain("3 to 20");
  });
  it("rejects spaces and symbols inside", () => {
    expect(validateAlias("to ni")).toContain("letters, numbers");
    expect(validateAlias("toni!")).toContain("letters, numbers");
  });
  it("rejects reserved names in any capitals", () => {
    expect(validateAlias("Admin")).toContain("reserved");
    expect(validateAlias("MIRA")).toContain("reserved");
  });
});

describe("suggestAlias", () => {
  it("turns a name into an alias", () => {
    expect(suggestAlias("Toni Bih")).toBe("toni_bih");
  });
  it("gives nothing for a name that is too short or missing", () => {
    expect(suggestAlias("A")).toBe("");
    expect(suggestAlias(null)).toBe("");
  });
  it("keeps it to the maximum length with no trailing underscore", () => {
    expect(suggestAlias("x".repeat(40))).toHaveLength(20);
    expect(suggestAlias("abcdefghijklmnopqrs tuv")).toBe("abcdefghijklmnopqrs");
  });
});

describe("checkBirthDate", () => {
  const now = new Date(Date.UTC(2026, 11, 10)); // 10 December 2026

  it("accepts someone who turns 18 today", () => {
    expect(checkBirthDate("2008-12-10", now)).toEqual({ ok: true, birthYear: 2008 });
  });
  it("refuses someone who turns 18 tomorrow, and marks them as too young", () => {
    expect(checkBirthDate("2008-12-11", now)).toMatchObject({ ok: false, tooYoung: true });
  });
  it("accepts an adult and keeps only the year", () => {
    expect(checkBirthDate("2000-01-01", now)).toEqual({ ok: true, birthYear: 2000 });
  });
  it("accepts a real leap day and rejects a made-up one", () => {
    expect(checkBirthDate("2000-02-29", now).ok).toBe(true);
    expect(checkBirthDate("2023-02-29", now)).toMatchObject({
      ok: false,
      message: "Enter a real date.",
    });
  });
  it("rejects a date in the future", () => {
    expect(checkBirthDate("2027-01-01", now)).toMatchObject({
      ok: false,
      message: "That date is in the future.",
    });
  });
  it("rejects empty, nonsense and pre-1900 input", () => {
    expect(checkBirthDate("", now)).toMatchObject({
      ok: false,
      message: "Choose your date of birth.",
    });
    expect(checkBirthDate("not a date", now)).toMatchObject({
      ok: false,
      message: "Enter a real date.",
    });
    expect(checkBirthDate("1899-12-31", now)).toMatchObject({
      ok: false,
      message: "Enter a real date.",
    });
  });
});

describe("ageOn", () => {
  it("counts the birthday itself", () => {
    expect(ageOn({ year: 2000, month: 6, day: 15 }, { year: 2026, month: 6, day: 15 })).toBe(26);
    expect(ageOn({ year: 2000, month: 6, day: 15 }, { year: 2026, month: 6, day: 14 })).toBe(25);
  });
});
