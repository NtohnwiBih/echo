import type { MemoryType } from "./schema";

const HEALTH =
  /\b(?:allerg\w*|diabet\w*|asthma\w*|epilep\w*|pregnan\w*|medicat\w*|disabilit\w*|phobia)\b/i;
const FEAR = /\b(?:scared?|afraid|fear\w*|panic\w*|anxi\w*|terrif\w*|lonely|grie\w*)\b/i;
const NAME = /\b(?:name is|named|called|name)\b/i;
const FAMILY =
  /\b(?:brother|sister|mother|father|parents?|wife|husband|partner|child|children|son|daughter|cousin|friend)\b/i;
const WORK =
  /\b(?:works?|worked|job|creator|engineer|nurse|student|studies|studied|profession|career)\b/i;
const AGE = /\b\d+ years? old\b|\bage\b/i;
const TEMPORARY =
  /\b(?:new to|just arrived|arrived (?:today|this morning)|later|tonight|currently|right now|at the moment|planning to|plans? to|going to meet|in the evening|this evening|this morning|\btoday\b|newcomer|visiting|interested in finding|exploring)\b/i;

/** Memories below this importance are not stored. */
export const MIN_IMPORTANCE = 3;

/**
 * Importance decided by rules, not by the model, which rates everything 5.
 * Provisional: the first rule that matches wins, and temporary states are capped.
 */
export function calibrateImportance(memory: {
  type: MemoryType;
  content: string;
  importance: number;
}): number {
  const { type, content } = memory;
  if (HEALTH.test(content)) return 5;

  let value: number;
  if (type === "emotion") value = FEAR.test(content) ? 4 : 2;
  else if (type === "promise") value = isCommitment(content) ? 4 : 3;
  else if (type === "event" || type === "preference") value = 3;
  else if (NAME.test(content) || FAMILY.test(content)) value = 4;
  else if (WORK.test(content) || AGE.test(content)) value = 3;
  else value = Math.min(Math.max(memory.importance, 1), 3); // unclassified: never above 3

  return type !== "promise" && TEMPORARY.test(content) ? Math.min(value, 2) : value;
}

export function worthKeeping(importance: number): boolean {
  return importance >= MIN_IMPORTANCE;
}

/** True for a health fact: always worth remembering. */
export function isHealthMemory(content: string): boolean {
  return HEALTH.test(content);
}

const PLAYER_NAME = /\bplayer(?:'|\u2019)s name is\b|\bplayer is (?:called|named)\b/i;

/** True for the memory that holds the player's own name. */
export function isNameMemory(content: string): boolean {
  return PLAYER_NAME.test(content);
}

/** A memory typed as a promise needs a commitment in its words; without one it is a preference. */
export function retypeMemory(memory: { type: MemoryType; content: string }): MemoryType {
  return memory.type === "promise" && !isCommitment(memory.content) ? "preference" : memory.type;
}

const PROMISE_WORDS = /\b(?:promis\w*|swear|swore|agreed|committed|give (?:you )?my word)\b/i;
const FUTURE = /\b(?:will|going to|gonna)\b/i;
const DATE_CUE =
  /\b(?:tomorrow|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday|next (?:week|month|year)|on \w+day|by \w+day)\b/i;

/** A real commitment: a promise word, or a plan with a date. "I will try it later" is a plan, not a promise. */
function isCommitment(text: string): boolean {
  return PROMISE_WORDS.test(text) || (FUTURE.test(text) && DATE_CUE.test(text));
}
