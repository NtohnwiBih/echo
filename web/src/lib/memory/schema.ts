import { z } from "zod";

export const MEMORY_TYPES = ["fact", "preference", "event", "promise", "emotion"] as const;

export type MemoryType = (typeof MEMORY_TYPES)[number];

/** What the model must return after reading a conversation. */
export const extractedMemorySchema = z.object({
  memories: z
    .array(
      z.object({
        type: z.enum(MEMORY_TYPES),
        content: z.string().min(3).max(200),
        importance: z.number().int().min(1).max(5),
        evidence: z
          .string()
          .min(3)
          .max(300)
          .describe(
            "The exact words the player wrote that support this memory, copied letter for letter.",
          ),
      }),
    )
    .max(12),
});

export type ExtractedMemories = z.infer<typeof extractedMemorySchema>;
