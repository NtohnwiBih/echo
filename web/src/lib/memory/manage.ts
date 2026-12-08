import { z } from "zod";
import type { PrismaClient } from "@/generated/prisma/client";
import { toVectorLiteral } from "../content/vector";
import { gatewayConfig } from "../gateway/config";
import type { Gateway } from "../gateway/gateway";

/** extractPromptVersion of a memory the player edited: not written by the model. */
export const HUMAN_VERSION = 0;

/** What a player may type: tidied whitespace, a few words up to a short sentence. */
export const memoryContentSchema = z
  .string()
  .transform((text) => text.replace(/\s+/g, " ").trim())
  .pipe(z.string().min(3, "Write at least a few words.").max(200, "Keep it under 200 characters."));

export type MemoryView = {
  id: string;
  characterSlug: string;
  characterName: string;
  type: string;
  content: string;
  importance: number;
  source: string | null;
  editedByPlayer: boolean;
  createdAt: Date;
};

export type MemoryGroup = { slug: string; name: string; memories: MemoryView[] };

export type UpdateResult =
  { ok: true } | { ok: false; reason: "not-found" | "invalid"; message?: string };

/** The player's own memories, most important first. */
export async function listMemories(prisma: PrismaClient, userId: string): Promise<MemoryView[]> {
  const rows = await prisma.memory.findMany({
    where: { userId, status: "active" },
    include: { character: { select: { slug: true, name: true } } },
    orderBy: [{ importance: "desc" }, { createdAt: "desc" }],
  });
  return rows.map((row) => ({
    id: row.id,
    characterSlug: row.character.slug,
    characterName: row.character.name,
    type: row.type,
    content: row.content,
    importance: row.importance,
    source: row.evidence,
    editedByPlayer: row.extractPromptVersion === HUMAN_VERSION,
    createdAt: row.createdAt,
  }));
}

/** Deletes one memory. False when it does not exist or is not this player's. */
export async function deleteMemory(
  prisma: PrismaClient,
  userId: string,
  id: string,
): Promise<boolean> {
  const { count } = await prisma.memory.deleteMany({ where: { id, userId } });
  return count === 1;
}

/** Forgets everything one character knows about this player. Returns how many were deleted. */
export async function deleteMemoriesOf(
  prisma: PrismaClient,
  userId: string,
  characterSlug: string,
): Promise<number> {
  const { count } = await prisma.memory.deleteMany({
    where: { userId, character: { slug: characterSlug } },
  });
  return count;
}

/** Changes the words of one memory and re-embeds it, so retrieval finds the new meaning. */
export async function updateMemory({
  prisma,
  gateway,
  userId,
  id,
  content,
}: {
  prisma: PrismaClient;
  gateway: Gateway;
  userId: string;
  id: string;
  content: string;
}): Promise<UpdateResult> {
  const parsed = memoryContentSchema.safeParse(content);
  if (!parsed.success) {
    return { ok: false, reason: "invalid", message: parsed.error.issues[0]?.message };
  }

  // Check ownership before spending an embedding call.
  const owned = await prisma.memory.count({ where: { id, userId, status: "active" } });
  if (owned === 0) return { ok: false, reason: "not-found" };

  const [vector] = await gateway.embedDocuments([parsed.data]);
  const literal = toVectorLiteral(vector);
  const [updated] = await prisma.$transaction([
    prisma.memory.updateMany({
      where: { id, userId },
      data: {
        content: parsed.data,
        evidence: null,
        extractPromptVersion: HUMAN_VERSION,
        embedModel: gatewayConfig.models.embed,
      },
    }),
    prisma.$executeRaw`UPDATE "Memory" SET embedding = ${literal}::vector WHERE id = ${id} AND "userId" = ${userId}`,
  ]);
  return updated.count === 1 ? { ok: true } : { ok: false, reason: "not-found" };
}

/** One group per character, sorted by name, each keeping the order it was given. */
export function groupByCharacter(memories: MemoryView[]): MemoryGroup[] {
  const groups = new Map<string, MemoryGroup>();
  for (const memory of memories) {
    const group = groups.get(memory.characterSlug) ?? {
      slug: memory.characterSlug,
      name: memory.characterName,
      memories: [],
    };
    group.memories.push(memory);
    groups.set(memory.characterSlug, group);
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** The line under a memory that says where it came from. */
export function describeSource(memory: Pick<MemoryView, "source" | "editedByPlayer">): string {
  if (memory.editedByPlayer) return "Edited by you";
  if (!memory.source) return "From your conversation";
  const text = memory.source.replace(/\s+/g, " ").trim();
  return `You said: \u201C${text.length > 140 ? `${text.slice(0, 137)}\u2026` : text}\u201D`;
}
