import { z } from "zod";
import type { Gateway } from "../gateway/gateway";
import type { ChatMessage } from "../gateway/types";

export const verdictSchema = z.object({ supported: z.boolean() });

export const VERIFY_PROMPT =
  "You check memories that a character wants to store about a player. You are given the player's own words and one memory. Answer supported = true only if the words directly state the memory, or state it in plain words that mean the same. Answer supported = false if the memory adds a preference, a feeling, a plan, a number or any other detail that the words do not say, or if it only guesses. A short remark about meeting at a time is a plan, not a preference. A feeling must be named or clearly shown, not guessed from a joke or a figure of speech.";

export function buildVerifyMessages({
  quote,
  memory,
  context = [],
}: {
  quote: string;
  memory: string;
  context?: string[];
}): ChatMessage[] {
  const background = context.length
    ? `Earlier messages from the player:\n${context.map((line) => `- ${line}`).join("\n")}\n\n`
    : "";
  return [
    { role: "system", content: VERIFY_PROMPT },
    {
      role: "user",
      content: `${background}Player's words: ${quote}\nMemory: ${memory}\nIs the memory supported by the player's words?`,
    },
  ];
}

/** Asks the model whether the quote supports the memory. Temperature zero. */
export async function verifyMemory({
  gateway,
  quote,
  memory,
  context,
}: {
  gateway: Gateway;
  quote: string;
  memory: string;
  context?: string[];
}): Promise<boolean> {
  const verdict = await gateway.extractJSON({
    schema: verdictSchema,
    messages: buildVerifyMessages({ quote, memory, context }),
    temperature: 0,
    retries: 1,
  });
  return verdict.supported;
}
