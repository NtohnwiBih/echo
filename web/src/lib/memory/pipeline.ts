import type { Gateway } from "../gateway/gateway";
import { selectEvidence } from "./evidence";
import type { TranscriptLine } from "./extract-prompt";
import { findSource, groundingProblem } from "./grounding";
import { calibrateImportance, retypeMemory, worthKeeping } from "./importance";
import type { ExtractedMemory } from "./store";
import { verifyMemory } from "./verify";

export type KeptMemory = ExtractedMemory & { source: string | null };

// A model's guess about what the player knows or feels is not something the player said.
const INFERENCE =
  /\b(?:not aware|unaware|seems?|appears?|probably|might|is curious|interested in learning|is excited)\b/i;

/** Removes memories that say the same thing: models sometimes repeat one a dozen times. */
export function dedupeBatch<T extends { content: string }>(memories: T[]): T[] {
  const seen = new Set<string>();
  return memories.filter((memory) => {
    const key = memory.content
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Filters what the model extracted: repeats and guesses are dropped, then names
 * and numbers the player never said, then the verifier is asked whether the
 * relevant part of the conversation supports each memory, then importance is
 * set by rules and minor memories are dropped.
 */
export async function refineMemories({
  gateway,
  memories,
  transcript,
  characterName,
  allowedNames,
  verify = true,
}: {
  gateway: Gateway;
  memories: ExtractedMemory[];
  transcript: TranscriptLine[];
  characterName: string;
  allowedNames?: Set<string>;
  verify?: boolean;
}): Promise<{ kept: KeptMemory[]; dropped: string[] }> {
  const playerTexts = transcript
    .filter((line) => line.speaker === "player")
    .map((line) => line.text);
  const kept: KeptMemory[] = [];
  const dropped: string[] = [];

  for (const memory of dedupeBatch(memories)) {
    if (INFERENCE.test(memory.content)) {
      dropped.push(`a guess, not something the player said: ${memory.content}`);
      continue;
    }
    const problem = groundingProblem(memory, playerTexts, allowedNames);
    if (problem) {
      dropped.push(`not grounded (${problem}): ${memory.content}`);
      continue;
    }
    const excerpt = selectEvidence(memory.content, transcript, characterName);
    if (!excerpt) {
      dropped.push(`no message from the player mentions it: ${memory.content}`);
      continue;
    }
    if (verify) {
      // A failed check counts as "not supported": precision matters more than recall.
      const supported = await verifyMemory({ gateway, excerpt, memory: memory.content }).catch(
        () => false,
      );
      if (!supported) {
        dropped.push(`not supported by what the player said: ${memory.content}`);
        continue;
      }
    }
    const type = retypeMemory(memory);
    const importance = calibrateImportance({ ...memory, type });
    if (!worthKeeping(importance)) {
      dropped.push(`too minor (importance ${importance}): ${memory.content}`);
      continue;
    }
    kept.push({ ...memory, type, importance, source: findSource(memory.content, playerTexts) });
  }
  return { kept, dropped };
}
