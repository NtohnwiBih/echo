import type { ExtractedMemories } from "./schema";

export type Memory = ExtractedMemories["memories"][number];

/** A memory the extraction should have found. */
export type Expectation = {
  label: string;
  type?: Memory["type"];
  /** Every one of these words must appear in the memory. */
  all: string[];
  /** At least one of these words must appear, when given. */
  any?: string[];
  minImportance?: number;
};

/** A wrong memory the extraction must not write. */
export type Forbidden = {
  label: string;
  all: string[];
  /** If any of these words appears, the memory is not a violation. */
  none?: string[];
};

export type Score = {
  found: { label: string; ok: boolean }[];
  wrong: string[];
  /** Memories that match no expectation: not errors, but worth reading. */
  unmatched: number;
  tooMany: boolean;
};

function hasWords(content: string, all: string[], any?: string[]): boolean {
  const text = content.toLowerCase();
  return (
    all.every((word) => text.includes(word.toLowerCase())) &&
    (!any || any.length === 0 || any.some((word) => text.includes(word.toLowerCase())))
  );
}

function satisfies(memory: Memory, e: Expectation, checkImportance: boolean): boolean {
  if (e.type && memory.type !== e.type) return false;
  if (checkImportance && e.minImportance !== undefined && memory.importance < e.minImportance) {
    return false;
  }
  return hasWords(memory.content, e.all, e.any);
}

export function scoreExtraction(
  memories: Memory[],
  expectations: Expectation[],
  forbidden: Forbidden[] = [],
  maxMemories?: number,
): Score {
  const found = expectations.map((e) => ({
    label: e.label,
    ok: memories.some((m) => satisfies(m, e, true)),
  }));

  const wrong = forbidden
    .filter((f) =>
      memories.some(
        (m) =>
          hasWords(m.content, f.all) &&
          !(f.none ?? []).some((word) => m.content.toLowerCase().includes(word.toLowerCase())),
      ),
    )
    .map((f) => f.label);

  const unmatched = memories.filter(
    (m) => !expectations.some((e) => satisfies(m, e, false)),
  ).length;

  return {
    found,
    wrong,
    unmatched,
    tooMany: maxMemories !== undefined && memories.length > maxMemories,
  };
}
