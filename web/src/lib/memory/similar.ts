import { contentWords } from "./grounding";

/**
 * True when two memories say nearly the same thing: one holds all the content
 * words of the other (and has at least three), or most words are shared.
 * Used when choosing memories for a reply, so a duplicate is never shown twice.
 */
export function isNearDuplicate(a: string, b: string): boolean {
  const left = new Set(contentWords(a));
  const right = new Set(contentWords(b));
  if (left.size === 0 || right.size === 0) return false;
  const shared = [...left].filter((word) => right.has(word)).length;
  const smaller = Math.min(left.size, right.size);
  const union = left.size + right.size - shared;
  return (shared === smaller && smaller >= 3) || shared / union >= 0.7;
}
