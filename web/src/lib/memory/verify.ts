import { z } from "zod";
import type { Gateway } from "../gateway/gateway";
import type { ChatMessage } from "../gateway/types";

export const verdictSchema = z.object({ supported: z.boolean() });

/** The tested wording is data/prompts/verify-examples.txt; a test keeps the two identical. */
export const VERIFY_PROMPT = `You check memories that a character wants to store about a player. You are given lines from a conversation. Lines marked Player said are the player's own words. Lines marked with the character's name are context only, not evidence.
Answer supported = true when the player's own words state the memory, or state it in different words that mean the same, even if the memory is shorter. Also answer true when the player confirms or corrects something the character said.
Answer supported = false when the memory contains something the player did not say (a preference, a feeling, a plan, a number or any other detail), when it only repeats something the character said, or when it only guesses. A short remark about meeting at a time is a plan, not a preference. A feeling must be named or clearly shown, not guessed from a joke or a question.
Examples:
Player said: I take my coffee black. Memory: The player drinks black coffee. Answer: supported = true (same meaning, different words).
Player said: I take my coffee black. Memory: The player drinks coffee every morning. Answer: supported = false (every morning was not said).
Player said: Ha, that café was awful. Memory: The player hates cafés. Answer: supported = false (one café became all cafés).
Mira said: You grew up near the coast, didn't you? Player said: No, I grew up inland. Memory: The player grew up inland. Answer: supported = true (the player corrected the character).
Player said: I'm walking to the market with my dog Pip. Memory: The player has a dog named Pip. Answer: supported = true.`;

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
