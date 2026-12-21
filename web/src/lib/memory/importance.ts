import type { MemoryType } from "./schema";

export const HEALTH =
  /\b(?:allerg\w*|anaphyla\w*|intoleran\w*|diabet\w*|asthma\w*|epilep\w*|pregnan\w*|medicat\w*|disabilit\w*|\w*phobia)\b/i;
const FEAR = /\b(?:scared?|afraid|fear\w*|panic\w*|anxi\w*|terrif\w*|lonely|grie\w*)\b/i;
const NAME = /\b(?:name is|named|called|name)\b/i;
const FAMILY =
  /\b(?:brother|sister|mother|mum|mom|father|dad|parents?|wife|husband|partner|girlfriend|boyfriend|spouse|child|children|kids?|son|daughter|baby|grand\w+|cousin|aunt|uncle|niece|nephew|friend|colleague|boss|neighbou?r|roommate)\b/i;
const PETS = /\b(?:dogs?|cats?|pets?|puppy|kitten|parrot|horse|rabbit)\b/i;
const WORK =
  /\b(?:works?|worked|working|jobs?|career|profession|occupation|employed|unemployed|retired|student|studies|studied|studying|degree|university|business|company|freelanc\w+|engineer|nurse|teacher|doctor|developer|designer|artist|writer|musician|creator|driver|chef|farmer|lawyer|manager|photographer|[a-z]{4,}ist)\b/i;
const AGE = /\b\d+ years? old\b|\bage\b/i;
const IDENTITY =
  /\b(?:years? old|birthday|born|lives?|living|lived|grew up|raised|(?:is|are|comes?) from|hometown|moved|moving|relocat\w+|native|nationality|citizen\w*|speaks?|language|married|single|divorced|widow\w*|vegetarian|vegan)\b/i;
const HOBBY =
  /\b(?:plays?|practices?|collects?|hobby|hobbies|paints?|sings?|dances?|cooks?|climbs?|volunteers?)\b/i;
const LASTING_PREFERENCE =
  /\b(?:prefers?|likes?|loves?|enjoys?|hates?|dislikes?|favou?rite|can(?:'|\u2019)?t stand)\b/i;
// A "preference" that says nothing: everyone prefers a city that fits their needs.
const VAGUE =
  /\b(?:fits? (?:their|your|my) needs|a good time|good fit|the little things|something|anything|everything|whatever)\b/i;
const TEMPORARY =
  /\b(?:new to|just arrived|arrived (?:today|this morning)|later|tonight|currently|right now|at the moment|newcomer|visiting|interested in finding|exploring|planning to|plans? to|going to meet|in the evening|this evening|this morning|today|(?:wants?|would like|going) to try)\b/i;

/** Memories below this importance are not stored. */
export const MIN_IMPORTANCE = 3;

/** True for something a friend would still care about next month: people, pets, work, where you live, lasting likes, fears. */
export function isLasting(content: string): boolean {
  return (
    FAMILY.test(content) ||
    PETS.test(content) ||
    WORK.test(content) ||
    AGE.test(content) ||
    IDENTITY.test(content) ||
    HOBBY.test(content) ||
    FEAR.test(content) ||
    (LASTING_PREFERENCE.test(content) && !VAGUE.test(content))
  );
}

/**
 * Importance decided by rules, not by the model, which rates everything 5. A memory that is not
 * a lasting thing is worth 2 and is not kept: how a conversation began, what the player is doing
 * right now, a mood, or an empty statement. Temporary states are capped at 2.
 */
export function calibrateImportance(memory: {
  type: MemoryType;
  content: string;
  importance: number;
}): number {
  const { type, content } = memory;
  if (HEALTH.test(content)) return 5;

  let value: number;
  if (type === "emotion") value = FEAR.test(content) ? 4 : FAMILY.test(content) ? 3 : 2;
  else if (type === "promise") value = isCommitment(content) ? 4 : 3;
  else if (type === "fact" && (NAME.test(content) || FAMILY.test(content))) value = 4;
  else if (type === "fact" && FEAR.test(content)) value = 4;
  else value = isLasting(content) ? 3 : 2;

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

const PROMISE_WORDS = /\b(?:promis\w*|swear|swore|agreed|committed|give (?:you )?my word)\b/i;
const FUTURE = /\b(?:will|going to|gonna)\b/i;
const DATE_CUE =
  /\b(?:tomorrow|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday|next (?:week|month|year)|on \w+day|by \w+day)\b/i;

/** A real commitment: a promise word, or a plan with a date. "I will try it later" is a plan, not a promise. */
function isCommitment(text: string): boolean {
  return PROMISE_WORDS.test(text) || (FUTURE.test(text) && DATE_CUE.test(text));
}

/** A memory typed as a promise needs a commitment in its words; without one it is a preference. */
export function retypeMemory(memory: { type: MemoryType; content: string }): MemoryType {
  if (HEALTH.test(memory.content)) return "fact"; // an allergy is not a preference
  return memory.type === "promise" && !isCommitment(memory.content) ? "preference" : memory.type;
}
