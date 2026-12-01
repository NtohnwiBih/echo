// Capitalised words that are not details of the story: pronouns and articles.
const EXEMPT = new Set([
  "The",
  "A",
  "An",
  "This",
  "That",
  "These",
  "Those",
  "His",
  "Her",
  "Their",
  "Its",
  "It",
  "He",
  "She",
  "They",
  "I",
  "We",
  "You",
  "Player",
]);

function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

/** True when the quoted words really appear in something the player wrote. */
export function quoteInPlayerText(evidence: string, playerMessages: string[]): boolean {
  const quote = normalise(evidence).replace(/^[\s"'.]+|[\s"'.]+$/g, "");
  if (quote.length < 3) return false;
  return playerMessages.some((message) => normalise(message).includes(quote));
}

/** Capitalised words and numbers in a memory: the details a model likes to invent. */
export function detailsIn(content: string): string[] {
  const out: string[] = [];
  for (const raw of content.replace(/\u2019/g, "'").split(/\s+/)) {
    const word = raw.replace(/'s$/i, "").replace(/[^A-Za-z0-9]/g, "");
    if (!word) continue;
    if (/^\d+$/.test(word) || (/^[A-Z][a-z]+$/.test(word) && !EXEMPT.has(word))) {
      out.push(word);
    }
  }
  return out;
}

export type Groundable = { content: string; evidence: string };

/** A memory is grounded when its quote is real and it invents no name or number. */
export function isGrounded(
  memory: Groundable,
  playerMessages: string[],
  allowedNames: Set<string> = new Set(),
): boolean {
  if (!quoteInPlayerText(memory.evidence, playerMessages)) return false;
  const playerText = normalise(playerMessages.join(" "));
  return detailsIn(memory.content).every(
    (detail) => allowedNames.has(detail) || playerText.includes(detail.toLowerCase()),
  );
}

export function splitGrounded<T extends Groundable>(
  memories: T[],
  playerMessages: string[],
  allowedNames?: Set<string>,
): { grounded: T[]; ungrounded: T[] } {
  const grounded: T[] = [];
  const ungrounded: T[] = [];
  for (const memory of memories) {
    (isGrounded(memory, playerMessages, allowedNames) ? grounded : ungrounded).push(memory);
  }
  return { grounded, ungrounded };
}
