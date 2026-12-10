/** Display helpers for the memory page. Stored text stays in the third person: that is how the character reads it. */

const IRREGULAR: Record<string, string> = {
  is: "are",
  has: "have",
  does: "do",
  was: "were",
  goes: "go",
  "isn't": "aren't",
  "hasn't": "haven't",
  "doesn't": "don't",
  "wasn't": "weren't",
};
const ADVERBS = new Set([
  "always",
  "never",
  "often",
  "usually",
  "sometimes",
  "also",
  "still",
  "really",
  "currently",
  "mostly",
]);

/** "prefers" -> "prefer", "misses" -> "miss", "studies" -> "study". Anything else is left alone. */
function toPlural(verb: string): string {
  const lower = verb.toLowerCase();
  if (IRREGULAR[lower]) return IRREGULAR[lower];
  if (/(ss|x|z|ch|sh)es$/.test(lower)) return verb.slice(0, -2);
  if (/ies$/.test(lower))
    return ["dies", "lies", "ties"].includes(lower) ? verb.slice(0, -1) : `${verb.slice(0, -3)}y`;
  if (/[^s]s$/.test(lower)) return verb.slice(0, -1);
  return verb; // used, spent, will, can
}

/** Their words become yours. */
function yourWords(text: string): string {
  return text.replace(/\btheir\b/g, "your").replace(/\bthemselves\b/g, "yourself");
}

/**
 * "The player has a cat allergy." -> "You have a cat allergy."
 * Only rewrites memories that start with "The player". Anything else, such as
 * "Toni has a brother named Daniel", is shown exactly as stored.
 */
export function toSecondPerson(content: string): string {
  const text = content.trim();

  const possessive = /^The player(?:'|\u2019)s\s+([\s\S]*)$/.exec(text);
  if (possessive) return `Your ${yourWords(possessive[1])}`;

  const subject = /^The player\s+([\s\S]*)$/.exec(text);
  if (!subject) return content;

  const words = subject[1].split(/\s+/);
  const at = ADVERBS.has(words[0].toLowerCase()) ? 1 : 0;
  const parts = at < words.length ? /^([A-Za-z'\u2019]+)([\s\S]*)$/.exec(words[at]) : null;
  if (parts) words[at] = `${toPlural(parts[1])}${parts[2]}`;
  return `You ${yourWords(words.join(" "))}`;
}

/** "5 minutes ago", "yesterday", "2 weeks ago". */
export function timeAgo(date: Date, now: Date): string {
  const seconds = Math.max(0, Math.round((now.getTime() - date.getTime()) / 1000));
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const ago = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;

  if (seconds < 60) return "just now";
  if (minutes < 60) return ago(minutes, "minute");
  if (hours < 24) return ago(hours, "hour");
  if (days === 1) return "yesterday";
  if (days < 14) return ago(days, "day");
  if (days < 60) return ago(Math.floor(days / 7), "week");
  return ago(Math.floor(days / 30), "month");
}

/** Importance 4 and 5 are core memories: names, health, family, promises. The rest are details. */
export function memoryTier(importance: number): "core" | "detail" {
  return importance >= 4 ? "core" : "detail";
}
