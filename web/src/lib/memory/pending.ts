import type { TranscriptLine } from "./extract-prompt";

export type StoredMessage = {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  createdAt: Date;
};

/** True when nothing has been said for at least `quietMinutes`. */
export function isQuiet(lastMessageAt: Date, now: Date, quietMinutes: number): boolean {
  return now.getTime() - lastMessageAt.getTime() >= quietMinutes * 60_000;
}

/** Messages not yet read for memories. Empty replies (a stopped reply) are skipped. */
export function newMessages(
  messages: StoredMessage[],
  extractedThrough: Date | null,
): StoredMessage[] {
  return messages.filter(
    (m) => m.content.trim() !== "" && (!extractedThrough || m.createdAt > extractedThrough),
  );
}

export function toTranscript(messages: StoredMessage[]): TranscriptLine[] {
  return messages.map((m): TranscriptLine => ({
    speaker: m.role === "USER" ? "player" : "character",
    text: m.content,
  }));
}
