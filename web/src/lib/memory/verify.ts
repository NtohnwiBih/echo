import { z } from "zod";
import type { Gateway } from "../gateway/gateway";
import type { ChatMessage } from "../gateway/types";

export const verdictSchema = z.object({ supported: z.boolean() });

/** The tested wording is in data/prompts/verify-base.txt; if you change one, change the other. */
export const VERIFY_PROMPT =
  "You check memories that a character wants to store about a player. You are given lines from a conversation. Lines marked Player said are the player's own words. Lines marked with the character's name are context only, not evidence. Answer supported = true only if the player's own words state the memory, state it in plain words that mean the same, or confirm or correct something the character said (for example, the player answering no, that is my cousin). Answer supported = false if the memory adds a preference, a feeling, a plan, a number or any other detail that the player did not say, if it only repeats something the character said, or if it only guesses. A short remark about meeting at a time is a plan, not a preference. A feeling must be named or clearly shown, not guessed from a joke or a question.";

export function buildVerifyMessages({
  excerpt,
  memory,
  prompt = VERIFY_PROMPT,
}: {
  excerpt: string;
  memory: string;
  prompt?: string;
}): ChatMessage[] {
  return [
    { role: "system", content: prompt },
    {
      role: "user",
      content: `Conversation excerpt:\n${excerpt}\n\nMemory: ${memory}\nIs the memory supported by the player's own words?`,
    },
  ];
}

/** Asks the model whether the excerpt supports the memory. Temperature zero. */
export async function verifyMemory({
  gateway,
  excerpt,
  memory,
  model,
  prompt,
}: {
  gateway: Gateway;
  excerpt: string;
  memory: string;
  model?: string;
  prompt?: string;
}): Promise<boolean> {
  const verdict = await gateway.extractJSON({
    schema: verdictSchema,
    messages: buildVerifyMessages({ excerpt, memory, prompt }),
    model,
    temperature: 0,
    retries: 1,
  });
  return verdict.supported;
}
