import { describe, it, expect } from "vitest";
import { NOTE_MAX, REPORT_REASONS, cleanNote, isReportReason, validateReport } from "./rules";

describe("isReportReason", () => {
  it("accepts every listed reason and nothing else", () => {
    for (const reason of REPORT_REASONS) expect(isReportReason(reason.id)).toBe(true);
    expect(isReportReason("spam")).toBe(false);
    expect(isReportReason("")).toBe(false);
  });
});

describe("cleanNote", () => {
  it("tidies spaces and returns null for an empty note", () => {
    expect(cleanNote("  it   made\nup a café ")).toBe("it made up a café");
    expect(cleanNote("   ")).toBeNull();
  });
  it("cuts a long note to the maximum", () => {
    expect(cleanNote("a".repeat(NOTE_MAX + 50))).toHaveLength(NOTE_MAX);
  });
});

describe("validateReport", () => {
  it("accepts a reason with no note", () => {
    expect(validateReport("unsafe", "")).toEqual({ ok: true, reason: "unsafe", note: null });
  });
  it("keeps a cleaned note", () => {
    expect(validateReport("invented", "  Made up a café.  ")).toEqual({
      ok: true,
      reason: "invented",
      note: "Made up a café.",
    });
  });
  it("rejects an unknown reason in plain words", () => {
    expect(validateReport("nonsense", "")).toEqual({ ok: false, message: "Choose a reason." });
  });
  it("asks for a note when the reason is something else", () => {
    expect(validateReport("other", "  ")).toEqual({ ok: false, message: "Tell us a little more." });
    expect(validateReport("other", "It repeated itself.").ok).toBe(true);
  });
});
