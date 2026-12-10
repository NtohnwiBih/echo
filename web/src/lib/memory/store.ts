import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@/generated/prisma/client";
import { toVectorLiteral } from "../content/vector";
import type { Gateway } from "../gateway/gateway";
import type { ExtractedMemories } from "./schema";
import { isNearDuplicate } from "./similar";

export type ExtractedMemory = ExtractedMemories["memories"][number] & { source?: string | null };

/**
 * A new memory this close in meaning to an existing one is treated as the same
 * memory. Provisional: tune it with real data.
 */
export const DUPLICATE_SCORE = 0.9;

export function isDuplicate(
  score: number | null | undefined,
  threshold = DUPLICATE_SCORE,
): boolean {
  return typeof score === "number" && score >= threshold;
}

/** Drops memories that repeat one already stored, or one earlier in the same batch, judged by their words. */
export function filterNewMemories<T extends { content: string }>(
  existing: string[],
  incoming: T[],
): { fresh: T[]; repeats: T[] } {
  const known = [...existing];
  const fresh: T[] = [];
  const repeats: T[] = [];
  for (const memory of incoming) {
    if (known.some((text) => isNearDuplicate(text, memory.content))) {
      repeats.push(memory);
      continue;
    }
    known.push(memory.content);
    fresh.push(memory);
  }
  return { fresh, repeats };
}

type SaveArgs = {
  prisma: PrismaClient;
  gateway: Gateway;
  userId: string;
  characterId: string;
  conversationId?: string;
  memories: ExtractedMemory[];
  promptVersion: number;
  embedModel: string;
};

/** Embeds each new memory and saves it, unless this user and character already hold nearly the same one. */
export async function saveMemories({
  prisma,
  gateway,
  userId,
  characterId,
  conversationId,
  memories,
  promptVersion,
  embedModel,
}: SaveArgs): Promise<{ saved: number; skipped: number }> {
  if (memories.length === 0) return { saved: 0, skipped: 0 };

  // First by words, with no model call: the cheap check goes first.
  const existing = await prisma.memory.findMany({
    where: { userId, characterId, status: "active" },
    select: { content: true },
  });
  const { fresh, repeats } = filterNewMemories(
    existing.map((m) => m.content),
    memories,
  );
  let skipped = repeats.length;
  if (fresh.length === 0) return { saved: 0, skipped };

  // Memories are written like documents, so no query prefix.
  const vectors = await gateway.embedDocuments(fresh.map((m) => m.content));
  let saved = 0;

  for (const [index, memory] of fresh.entries()) {
    const literal = toVectorLiteral(vectors[index]);

    // Then by meaning. Only this user's memories of this character are compared: nobody else's.
    const nearest = await prisma.$queryRaw<{ score: number }[]>`
      SELECT 1 - (embedding <=> ${literal}::vector) AS score
      FROM "Memory"
      WHERE "userId" = ${userId}
        AND "characterId" = ${characterId}
        AND status = 'active'
        AND embedding IS NOT NULL
      ORDER BY embedding <=> ${literal}::vector
      LIMIT 1
    `;
    if (isDuplicate(nearest[0]?.score)) {
      skipped++;
      continue;
    }

    const id = randomUUID();
    // The row and its embedding are saved together or not at all.
    await prisma.$transaction([
      prisma.memory.create({
        data: {
          id,
          userId,
          characterId,
          conversationId,
          type: memory.type,
          content: memory.content,
          importance: memory.importance,
          evidence: memory.source ?? null,
          extractPromptVersion: promptVersion,
          embedModel,
        },
      }),
      prisma.$executeRaw`UPDATE "Memory" SET embedding = ${literal}::vector WHERE id = ${id}`,
    ]);
    saved++;
  }
  return { saved, skipped };
}
