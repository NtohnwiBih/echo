import { describe, it, expect } from "vitest";
import { isQuiet, newMessages, toTranscript, type StoredMessage } from "./pending";

const at = (minutes: number) => new Date(2026, 10, 20, 12, minutes);
const msg = (
  id: string,
  role: StoredMessage["role"],
  content: string,
  minutes: number,
): StoredMessage => ({
  id,
  role,
  content,
  createdAt: at(minutes),
});

describe("isQuiet", () => {
  it("is quiet once the wait has passed, including exactly at the limit", () => {
    expect(isQuiet(at(0), at(5), 5)).toBe(true);
    expect(isQuiet(at(0), at(30), 5)).toBe(true);
  });

  it("is not quiet before the wait has passed", () => {
    expect(isQuiet(at(0), at(4), 5)).toBe(false);
  });

  it("is always quiet when the wait is zero", () => {
    expect(isQuiet(at(0), at(0), 0)).toBe(true);
  });
});

describe("newMessages", () => {
  const all = [
    msg("1", "USER", "Hi", 0),
    msg("2", "ASSISTANT", "Hello", 1),
    msg("3", "USER", "My name is Toni", 2),
  ];

  it("returns everything when nothing has been read", () => {
    expect(newMessages(all, null)).toHaveLength(3);
  });

  it("returns only messages after the last one read", () => {
    expect(newMessages(all, at(1)).map((m) => m.id)).toEqual(["3"]);
  });

  it("skips empty replies", () => {
    expect(newMessages([...all, msg("4", "ASSISTANT", "  ", 3)], null)).toHaveLength(3);
  });
});

describe("toTranscript", () => {
  it("labels who spoke", () => {
    expect(toTranscript([msg("1", "USER", "Hi", 0), msg("2", "ASSISTANT", "Hello", 1)])).toEqual([
      { speaker: "player", text: "Hi" },
      { speaker: "character", text: "Hello" },
    ]);
  });
});
