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
  /\b(?:new to|just arrived|arrived (?:today|this morning)|later|tonight|currently|right now|at the moment)\b/i;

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
  else if (type === "promise") value = 4;
  else if (type === "event" || type === "preference") value = 3;
  else if (NAME.test(content) || FAMILY.test(content)) value = 4;
  else if (WORK.test(content) || AGE.test(content)) value = 3;
  else value = Math.min(Math.max(memory.importance, 1), 3); // unclassified: never above 3

  return TEMPORARY.test(content) ? Math.min(value, 2) : value;
}

export function worthKeeping(importance: number): boolean {
  return importance >= MIN_IMPORTANCE;
}
