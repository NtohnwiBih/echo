export const MIN_AGE = 18;
export const ALIAS_MIN = 3;
export const ALIAS_MAX = 20;

// Names that would let someone pose as the platform or a character.
const RESERVED = new Set([
  "admin",
  "administrator",
  "echo",
  "support",
  "moderator",
  "staff",
  "system",
  "mira",
  "kael",
  "elyra",
]);

/** A problem with the alias, written for the person, or null when it is fine. */
export function validateAlias(alias: string): string | null {
  const value = alias.trim();
  if (value.length < ALIAS_MIN || value.length > ALIAS_MAX)
    return `Use ${ALIAS_MIN} to ${ALIAS_MAX} characters.`;
  if (!/^[A-Za-z0-9_]+$/.test(value)) return "Use only letters, numbers and underscores.";
  if (RESERVED.has(value.toLowerCase())) return "That alias is reserved. Try another.";
  return null;
}

/** An alias to start from, made from the name the provider gave us. Empty when nothing sensible comes out. */
export function suggestAlias(name: string | null | undefined): string {
  const cleaned = (name ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, ALIAS_MAX)
    .replace(/_+$/, "");
  return cleaned.length >= ALIAS_MIN ? cleaned : "";
}

type Day = { year: number; month: number; day: number };

/** "2000-02-29" -> its parts, or null if the text is not a real calendar date. */
function parseIsoDate(input: string): Day | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  // Build the date and read it back: 2023-02-30 rolls over to March, so it does not match.
  const date = new Date(Date.UTC(year, month - 1, day));
  const real =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return real ? { year, month, day } : null;
}

function toDay(date: Date): Day {
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

function isAfter(a: Day, b: Day): boolean {
  if (a.year !== b.year) return a.year > b.year;
  if (a.month !== b.month) return a.month > b.month;
  return a.day > b.day;
}

/** Whole years lived by `on`. The birthday itself counts. */
export function ageOn(birth: Day, on: Day): number {
  let age = on.year - birth.year;
  if (on.month < birth.month || (on.month === birth.month && on.day < birth.day)) age--;
  return age;
}

export type BirthCheck =
  { ok: true; birthYear: number } | { ok: false; message: string; tooYoung?: boolean };

export function checkBirthDate(input: string, now: Date = new Date()): BirthCheck {
  if (!input.trim()) return { ok: false, message: "Choose your date of birth." };
  const birth = parseIsoDate(input);
  if (!birth || birth.year < 1900) return { ok: false, message: "Enter a real date." };
  const today = toDay(now);
  if (isAfter(birth, today)) return { ok: false, message: "That date is in the future." };
  if (ageOn(birth, today) < MIN_AGE) {
    return { ok: false, message: `Echo is for adults, ${MIN_AGE} and over.`, tooYoung: true };
  }
  return { ok: true, birthYear: birth.year };
}
