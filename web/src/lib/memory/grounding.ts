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

export function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

/** Numbers (with colons, dots and commas kept) and capitalised words in a memory: the details a model likes to invent. */
export function detailsIn(content: string): string[] {
  const out: string[] = content.match(/\d[\d:.,]*\d|\d/g) ?? [];
  for (const raw of content.replace(/\u2019/g, "'").split(/\s+/)) {
    const word = raw.replace(/'s$/i, "").replace(/[^A-Za-z]/g, "");
    if (/^[A-Z][a-z]+$/.test(word) && !EXEMPT.has(word)) out.push(word);
  }
  return out;
}

export type Groundable = { content: string };

/** Why a memory is not grounded, or null when it is: every name and number in it must come from the player. */
export function groundingProblem(
  memory: Groundable,
  playerMessages: string[],
  allowedNames: Set<string> = new Set(),
): string | null {
  const playerText = normalise(playerMessages.join(" "));
  const invented = detailsIn(memory.content).filter(
    (detail) => !allowedNames.has(detail) && !mentions(playerText, detail),
  );
  return invented.length > 0 ? `the player never said: ${invented.join(", ")}` : null;
}

export function isGrounded(
  memory: Groundable,
  playerMessages: string[],
  allowedNames?: Set<string>,
): boolean {
  return groundingProblem(memory, playerMessages, allowedNames) === null;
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

const STOP = new Set([
  "the",
  "and",
  "that",
  "this",
  "with",
  "for",
  "has",
  "have",
  "are",
  "was",
  "were",
  "his",
  "her",
  "their",
  "player",
  "from",
  "about",
  "into",
  "than",
  "then",
  "they",
  "them",
  "you",
  "your",
  "its",
  "who",
]);

function stem(word: string): string {
  const base = word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word;
  return base.slice(0, 4);
}

export function contentWords(text: string): string[] {
  return normalise(text)
    .split(/[^a-z0-9:]+/)
    .filter((word) => word.length >= 3 && !STOP.has(word))
    .map(stem);
}

/** The player's message that best matches a memory: the "you said ..." on the memory page. */
export function findSource(content: string, playerMessages: string[]): string | null {
  const target = new Set(contentWords(content));
  let best: string | null = null;
  let bestScore = 0;
  for (const message of playerMessages) {
    const score = contentWords(message).filter((word) => target.has(word)).length;
    if (score > bestScore) {
      best = message;
      bestScore = score;
    }
  }
  return best;
}

/** True when the detail appears as a whole word or number, not inside another word ("toni" is not in "tonight"). */
function mentions(text: string, detail: string): boolean {
  const escaped = detail.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`).test(text);
}
