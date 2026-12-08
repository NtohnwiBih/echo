import type { TranscriptLine } from "./extract-prompt";
import { contentWords } from "./grounding";

/**
 * The part of the conversation that bears on one memory: the player's messages
 * that share the most words with it, each with the character's line just before
 * it, because a correction like "no, that's my cousin" only makes sense beside it.
 * Returns an empty string when no player message mentions the memory.
 */
export function selectEvidence(
  content: string,
  transcript: TranscriptLine[],
  characterName: string,
  maxMessages = 2,
): string {
  const target = new Set(contentWords(content));
  const picked = transcript
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => line.speaker === "player")
    .map(({ line, index }) => ({
      index,
      score: contentWords(line.text).filter((word) => target.has(word)).length,
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, maxMessages)
    .sort((a, b) => a.index - b.index);

  const blocks: string[] = [];
  for (const { index } of picked) {
    const before = transcript[index - 1];
    if (before && before.speaker === "character")
      blocks.push(`${characterName} said: ${before.text}`);
    blocks.push(`Player said: ${transcript[index].text}`);
  }
  return blocks.join("\n");
}
