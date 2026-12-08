import type { PrismaClient } from "@/generated/prisma/client";
import { toVectorLiteral } from "../content/vector";
import type { Gateway } from "../gateway/gateway";
import { isHealthMemory, isNameMemory } from "./importance";
import { isNearDuplicate } from "./similar";

export type RetrievedMemory = {
  id: string;
  type: string;
  content: string;
  importance: number;
  createdAt: Date;
  score: number; // cosine similarity to the question
};

export type MemoryRetrievalOptions = {
  limit: number; // the most memories to use
  minScore: number; // memories below this are not relevant
  maxAlways: number; // how many health facts and name memories are always included
};

// Provisional: probe-memory shows where the real cut-off belongs.
export const MEMORY_RETRIEVAL: MemoryRetrievalOptions = { limit: 4, minScore: 0.5, maxAlways: 2 };

type SearchArgs = {
  prisma: PrismaClient;
  gateway: Gateway;
  userId: string;
  characterId: string;
  question: string;
  candidates?: number;
};

/**
 * This player's active memories of this character, closest to the question.
 * Both ids are part of the query, so nobody else's memories can come back:
 * the backend enforces that, and the model is never asked to.
 */
export async function searchMemories({
  prisma,
  gateway,
  userId,
  characterId,
  question,
  candidates = 30,
}: SearchArgs): Promise<RetrievedMemory[]> {
  const literal = toVectorLiteral(await gateway.embedQuery(question));
  return prisma.$queryRaw<RetrievedMemory[]>`
    SELECT id, type, content, importance, "createdAt",
           1 - (embedding <=> ${literal}::vector) AS score
    FROM "Memory"
    WHERE "userId" = ${userId}
      AND "characterId" = ${characterId}
      AND status = 'active'
      AND embedding IS NOT NULL
    ORDER BY embedding <=> ${literal}::vector
    LIMIT ${candidates}
  `;
}

const HEALTH_TOPIC =
  /\b(?:caf[eé]s?|restaurants?|bars?|food|eat\w*|drink\w*|meals?|snacks?|pets?|cats?|dogs?|animals?|parks?|gardens?|outdoors?|trips?|visit\w*|recommend\w*|medic\w*|sugar|doctor|health|allerg\w*|sick|ill)\b/i;

/** True when the question is about food, places, animals or health: a health memory may matter. */
export function touchesHealth(question: string): boolean {
  return HEALTH_TOPIC.test(question);
}

/**
 * Chooses what goes in the prompt. Health facts and the player's name are always
 * included, because an indirect question ("a café near the cats?") scores low
 * against them. The rest must be close enough, and near-duplicates are skipped.
 */
export function pickMemories(
  candidates: RetrievedMemory[],
  { limit, minScore, maxAlways }: MemoryRetrievalOptions,
  includeHealth = true,
): RetrievedMemory[] {
  const chosen: RetrievedMemory[] = [];
  const add = (memory: RetrievedMemory) => {
    if (chosen.length >= limit) return;
    if (chosen.some((c) => isNearDuplicate(c.content, memory.content))) return;
    chosen.push(memory);
  };

  candidates
    .filter((m) => isNameMemory(m.content) || (includeHealth && isHealthMemory(m.content)))
    .sort((a, b) => b.importance - a.importance || b.score - a.score)
    .slice(0, maxAlways)
    .forEach(add);

  [...candidates]
    .filter((m) => m.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .forEach(add);

  return chosen;
}

export async function retrieveMemories(
  args: SearchArgs & { options?: MemoryRetrievalOptions },
): Promise<RetrievedMemory[]> {
  const found = await searchMemories(args);
  return pickMemories(found, args.options ?? MEMORY_RETRIEVAL, touchesHealth(args.question));
}
