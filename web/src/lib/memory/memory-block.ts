import { isHealthMemory, isNameMemory } from "./importance";

export const NO_MEMORY_BLOCK = "What you remember: nothing about this person yet.";

export const HEALTH_CAUTION =
  "One of these is about the player's health. You cannot know whether any place, food or product is safe for it. Never say that something is safe or free of an allergen. Say you cannot be sure and suggest they check.";

/**
 * The "What you remember" section of the prompt, built by the backend from the stored memories.
 * The alias the player chose is always known, like the name of someone who introduced themselves.
 */
export function buildMemoryBlock(memories: { content: string }[], alias?: string): string {
  const knowsName = memories.some((memory) => isNameMemory(memory.content));
  const nameLine = alias && !knowsName ? `The player's name is ${alias}.` : null;

  if (memories.length === 0) {
    return nameLine
      ? `What you remember: ${nameLine} Nothing else about this person yet.`
      : NO_MEMORY_BLOCK;
  }

  const lines = [
    "What you remember about this player (they told you these things):",
    ...(nameLine ? [`- ${nameLine}`] : []),
    ...memories.map((memory) => `- ${memory.content.replace(/\s+/g, " ").trim()}`),
  ];
  if (memories.some((memory) => isHealthMemory(memory.content))) lines.push(HEALTH_CAUTION);
  lines.push(
    "If a memory bears on what the player is asking or choosing, use it in your reply. Otherwise leave it out. Never claim to remember more than this.",
  );
  return lines.join("\n");
}
