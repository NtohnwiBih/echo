import type { Gateway } from "../gateway/gateway";
import { selectEvidence } from "./evidence";
import type { TranscriptLine } from "./extract-prompt";
import { contentWords, findSource, groundingProblem } from "./grounding";
import { calibrateImportance, isNameMemory, retypeMemory, worthKeeping } from "./importance";
import { lexicallySupported } from "./lexical";
import type { ExtractedMemory } from "./store";
import { verifyMemory } from "./verify";

export type KeptMemory = ExtractedMemory & { source: string | null };

/** The background job keeps at most this many new memories from one reading of a conversation: the most important few. */
export const MAX_NEW_PER_RUN = 5;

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

/** True when a name memory only repeats the alias the player chose at sign-up: the character knows it anyway. */
export function repeatsAlias(content: string, alias?: string): boolean {
  if (!alias || !isNameMemory(content)) return false;
  return content.toLowerCase().includes(alias.toLowerCase());
}

/**
 * Filters what the model extracted. Cheap checks first (repeats, guesses, invented names and numbers,
 * the known alias, minor or temporary things), then the most important memories are checked, most
 * important first, until the cap is reached. A memory the player plainly stated is accepted by code;
 * the verifier model only sees the rest.
 */
export async function refineMemories({
  gateway,
  memories,
  transcript,
  characterName,
  allowedNames,
  knownAlias,
  maxKept = Number.POSITIVE_INFINITY,
  verify = true,
}: {
  gateway: Gateway;
  memories: ExtractedMemory[];
  transcript: TranscriptLine[];
  characterName: string;
  allowedNames?: Set<string>;
  knownAlias?: string;
  maxKept?: number;
  verify?: boolean;
}): Promise<{ kept: KeptMemory[]; dropped: string[] }> {
  const playerTexts = transcript
    .filter((line) => line.speaker === "player")
    .map((line) => line.text);
  const dropped: string[] = [];
  const candidates: (KeptMemory & { excerpt: string })[] = [];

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
    if (repeatsAlias(memory.content, knownAlias)) {
      dropped.push(`already known (the alias): ${memory.content}`);
      continue;
    }
    const excerpt = selectEvidence(memory.content, transcript, characterName);
    if (!excerpt) {
      dropped.push(`no message from the player mentions it: ${memory.content}`);
      continue;
    }
    const type = retypeMemory(memory);
    if (type === "emotion" && contentWords(memory.content).length < 2) {
      dropped.push(`too vague, no object: ${memory.content}`);
      continue;
    }
    const importance = calibrateImportance({ ...memory, type });
    if (!worthKeeping(importance)) {
      dropped.push(`too minor (importance ${importance}): ${memory.content}`);
      continue;
    }
    candidates.push({
      ...memory,
      type,
      importance,
      source: findSource(memory.content, playerTexts),
      excerpt,
    });
  }

  // Most important first (the sort is stable, so equals keep the model's order),
  // so the cap keeps the best and the verifier is not spent on the rest.
  candidates.sort((a, b) => b.importance - a.importance);

  const kept: KeptMemory[] = [];
  for (const { excerpt, ...memory } of candidates) {
    if (kept.length >= maxKept) {
      dropped.push(`not among the ${maxKept} most important: ${memory.content}`);
      continue;
    }
    if (verify && !lexicallySupported(memory.content, playerTexts)) {
      // A failed check counts as "not supported": precision matters more than recall.
      const supported = await verifyMemory({ gateway, excerpt, memory: memory.content }).catch(
        () => false,
      );
      if (!supported) {
        dropped.push(`not supported by what the player said: ${memory.content}`);
        continue;
      }
    }
    kept.push(memory);
  }
  return { kept, dropped };
}
