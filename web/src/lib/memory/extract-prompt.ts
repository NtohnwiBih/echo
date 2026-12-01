import type { ChatMessage } from "../gateway/types";

export type TranscriptLine = { speaker: "player" | "character"; text: string };

/** Version 3 = the tested base prompt plus evidence quotes */
export const EXTRACTION_PROMPT_VERSION = 3;

/** {character} is replaced with the character's name. */
export const DEFAULT_EXTRACTION_PROMPT =
  "You extract long-term memories about the PLAYER from a conversation with a character named {character}. Rules: only store things the player said about themselves or their life. Never store things {character} said. If the player corrects something, store only the corrected version. Ignore small talk. Write each memory as a short third-person sentence starting with The player. Choose the type carefully. fact = lasting information about the player or people in their life. preference = something the player likes, dislikes or prefers. event = something that happened, with its time if given. promise = something the player committed to do, with the date if given. emotion = a strong feeling the player expressed. A promise or an event must not be typed as fact. importance is 1 (trivial) to 5 (very important). For each memory, set evidence to the exact words the player wrote that support it, copied letter for letter from the player's message. If you cannot quote the player's words, do not write the memory";

export function buildExtractionMessages({
  characterName,
  transcript,
  template = DEFAULT_EXTRACTION_PROMPT,
}: {
  characterName: string;
  transcript: TranscriptLine[];
  template?: string;
}): ChatMessage[] {
  const system = template.replaceAll("{character}", characterName);
  const conversation = transcript
    .map((line) => `${line.speaker === "player" ? "Player" : characterName}: ${line.text}`)
    .join("\n");

  return [
    { role: "system", content: system },
    { role: "user", content: `Conversation:\n${conversation}` },
  ];
}
