import { describe, it, expect } from "vitest";
import { memoryTypeLabel } from "./labels";
import { MEMORY_TYPES } from "./schema";

describe("memoryTypeLabel", () => {
  it("has a friendly name for every memory type", () => {
    for (const type of MEMORY_TYPES) expect(memoryTypeLabel(type)).not.toBe("Something you said");
  });
  it("falls back for an unknown type", () => {
    expect(memoryTypeLabel("rumour")).toBe("Something you said");
  });
});
