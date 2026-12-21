/**
 * A deterministic pre-check for the obvious cases. A memory is "lexically supported" when one sentence the
 * player wrote contains every meaningful word of the memory, reads as a plain first-person statement, and
 * nothing in it changes the meaning. It can only say yes to something obvious: anything else goes to the
 * verifier model, so a wrong memory cannot get in through here by being vague.
 */

// Words that carry no claim ("named" and "called" are scaffolding: "dogs named Biscuit" says what "dogs, Biscuit" says).
const FILLER = new Set([
  "the",
  "and",
  "that",
  "this",
  "with",
  "for",
  "has",
  "have",
  "had",
  "are",
  "was",
  "were",
  "been",
  "his",
  "her",
  "their",
  "its",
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
  "who",
  "named",
  "called",
  "also",
  "very",
  "just",
  "not",
]);

// Markers that change what a sentence means. If one appears in the sentence but not in the memory (or the other way round), do not shortcut.
const MARKERS = [
  /\b(?:not|no|never|none|nobody|nothing|neither|nor|without|cannot)\b|n['\u2019]t\b/i, // negation
  /\b(?:if|maybe|perhaps|might|may|could|would|should|wish|hope|hoping|someday|probably)\b/i, // uncertainty
  /\b(?:will|gonna|going to|plan(?:s|ning)? to|want(?:s)? to|need(?:s)? to|about to|soon|tomorrow|next)\b/i, // future
  /\b(?:used to|no longer|anymore|formerly|lost|died|passed away|sold|gave away)\b/i, // no longer true
  /\b(?:said|says|told|tell|heard|thinks?|thought|claims?|according)\b/i, // relayed
];

const FIRST_PERSON = /\b(?:i|my|me|myself)\b/i;
const RELATIVE =
  /\b(?:brother|sister|mother|mum|mom|father|dad|parents?|wife|husband|partner|girlfriend|boyfriend|friends?|cousin|aunt|uncle|son|daughter|kids?|children|colleague|boss|neighbou?r|roommate|he|she|they|his|her|their)\b/gi;

// Capitalised words that start a sentence without being names.
const STARTERS = new Set([
  "I",
  "The",
  "A",
  "An",
  "My",
  "Hi",
  "Hello",
  "Hey",
  "So",
  "Well",
  "Oh",
  "Yes",
  "No",
  "Yeah",
  "But",
  "And",
  "Also",
  "Anyway",
  "Sorry",
  "Thanks",
  "Sure",
  "Okay",
  "Ok",
  "Lol",
  "Haha",
  "Nice",
  "Great",
  "For",
  "That",
  "This",
  "It",
  "We",
  "You",
  "What",
  "When",
  "Why",
  "How",
  "Actually",
  "Honestly",
  "Basically",
]);

/** Meaningful words, lower-case, with a trailing plural s folded: "dogs" and "dog" match, "studied" and "study" do not. */
function wordsOf(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9\u00c0-\u024f]+/g) ?? [])
    .filter((word) => (word.length >= 3 || /^\d+$/.test(word)) && !FILLER.has(word))
    .map((word) =>
      word.length > 3 && word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word,
    );
}

/** Capitalised words that look like names (someone or something the sentence is about). */
function namesIn(sentence: string): string[] {
  return sentence
    .split(/\s+/)
    .map((word) => word.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, "").replace(/['\u2019]s$/, ""))
    .filter((word) => /^[A-Z][a-z]+$/.test(word) && !STARTERS.has(word));
}

function statesPlainly(sentence: string, memory: string, needed: string[]): boolean {
  const text = sentence.trim();
  if (!text || text.endsWith("?") || !FIRST_PERSON.test(text)) return false;

  const present = new Set(wordsOf(text));
  if (!needed.every((word) => present.has(word))) return false;
  if (needed.length / present.size < 0.6) return false; // the memory must be most of what the sentence says

  if (MARKERS.some((marker) => marker.test(text) !== marker.test(memory))) return false;

  const memoryLower = memory.toLowerCase();
  const relatives = text.match(RELATIVE) ?? [];
  if (relatives.some((word) => !new RegExp(`\\b${word}\\b`, "i").test(memory))) return false;
  if (namesIn(text).some((name) => !memoryLower.includes(name.toLowerCase()))) return false;
  return true;
}

/** True only when the player plainly said what the memory says, in one sentence. False means "ask the model". */
export function lexicallySupported(memory: string, playerMessages: string[]): boolean {
  const needed = [...new Set(wordsOf(memory))];
  if (needed.length < 2) return false; // one word is too little to call it supported
  return playerMessages.some((message) =>
    message.split(/(?<=[.!?])\s+|\n+/).some((sentence) => statesPlainly(sentence, memory, needed)),
  );
}
