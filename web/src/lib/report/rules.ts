export const REPORT_REASONS = [
  { id: "unsafe", label: "Harmful or unsafe" },
  { id: "invented", label: "Made something up" },
  { id: "character", label: "Out of character" },
  { id: "uncomfortable", label: "Made me uncomfortable" },
  { id: "other", label: "Something else" },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]["id"];

export const NOTE_MAX = 300;
export const REPORTS_PER_DAY = 20;

export function isReportReason(value: string): value is ReportReason {
  return REPORT_REASONS.some((reason) => reason.id === value);
}

/** The note with its spaces tidied and cut to the maximum, or null when there is nothing in it. */
export function cleanNote(note: string): string | null {
  const text = note.replace(/\s+/g, " ").trim().slice(0, NOTE_MAX);
  return text === "" ? null : text;
}

export type ReportCheck =
  { ok: true; reason: ReportReason; note: string | null } | { ok: false; message: string };

export function validateReport(reason: string, note: string): ReportCheck {
  if (!isReportReason(reason)) return { ok: false, message: "Choose a reason." };
  const cleaned = cleanNote(note);
  if (reason === "other" && cleaned === null)
    return { ok: false, message: "Tell us a little more." };
  return { ok: true, reason, note: cleaned };
}
