import type { PrismaClient } from "@/generated/prisma/client";
import { gatewayConfig } from "../gateway/config";
import { ExtractError, type Gateway } from "../gateway/gateway";
import { buildExtractionMessages, EXTRACTION_PROMPT_VERSION } from "./extract-prompt";
import { isQuiet, newMessages, toTranscript, type StoredMessage } from "./pending";
import { extractedMemorySchema } from "./schema";
import { saveMemories } from "./store";
import { splitGrounded } from "./grounding";
import { calibrateImportance, worthKeeping } from "./importance";
import { verifyMemory } from "./verify";

export type JobRow = {
  conversationId: string;
  status: "extracted" | "waiting" | "nothing-new" | "failed";
  saved: number;
  skipped: number;
  detail?: string;
  dropped: string[];
};

/**
 * Reads conversations that have gone quiet and saves what the player told the
 * character. Safe to run again and again: a conversation is only read once past
 * the last message already read, and the position only moves on success.
 */
export async function extractPending({
  prisma,
  gateway,
  quietMinutes = 5,
  now = new Date(),
  allowedNames,
}: {
  prisma: PrismaClient;
  gateway: Gateway;
  quietMinutes?: number;
  now?: Date;
  allowedNames?: Set<string>;
}): Promise<JobRow[]> {
  const conversations = await prisma.conversation.findMany({
    include: {
      character: { select: { name: true } },
      messages: { orderBy: { createdAt: "asc" } },
    },
    orderBy: { createdAt: "asc" },
    take: 50, // plenty for development; a real queue replaces this later
  });

  const rows: JobRow[] = [];

  for (const conversation of conversations) {
    const messages: StoredMessage[] = conversation.messages.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      createdAt: m.createdAt,
    }));
    const fresh = newMessages(messages, conversation.extractedThrough);
    const row = {
      conversationId: conversation.id,
      saved: 0,
      skipped: 0,
      dropped: [] as string[],
    };

    if (!fresh.some((m) => m.role === "USER")) {
      rows.push({ ...row, status: "nothing-new" });
      continue;
    }
    const last = fresh[fresh.length - 1];
    if (!isQuiet(last.createdAt, now, quietMinutes)) {
      rows.push({ ...row, status: "waiting" });
      continue;
    }

    try {
      const { memories } = await gateway.extractJSON({
        schema: extractedMemorySchema,
        messages: buildExtractionMessages({
          characterName: conversation.character.name,
          transcript: toTranscript(fresh),
        }),
      });
      const playerTexts = fresh.filter((m) => m.role === "USER").map((m) => m.content);
      const { grounded, ungrounded } = splitGrounded(memories, playerTexts, allowedNames);
      const dropped = ungrounded.map((m) => `not grounded: ${m.content}`);
      const kept: typeof grounded = [];
      for (const memory of grounded) {
        // A failed check counts as "not supported": precision matters more than recall.
        const supported = await verifyMemory({
          gateway,
          quote: memory.evidence,
          memory: memory.content,
          context: playerTexts,
        }).catch(() => false);
        if (!supported) {
          dropped.push(`not supported by its quote: ${memory.content}`);
          continue;
        }
        const importance = calibrateImportance(memory);
        if (!worthKeeping(importance)) {
          dropped.push(`too minor (importance ${importance}): ${memory.content}`);
          continue;
        }
        kept.push({ ...memory, importance });
      }

      const result = await saveMemories({
        prisma,
        gateway,
        userId: conversation.userId,
        characterId: conversation.characterId,
        conversationId: conversation.id,
        memories: kept,
        promptVersion: EXTRACTION_PROMPT_VERSION,
        embedModel: gatewayConfig.models.embed,
      });
      await prisma.conversation.update({
        where: { id: conversation.id },
        data: { extractedThrough: last.createdAt },
      });
      rows.push({
        ...row,
        ...result,
        dropped,
        status: "extracted",
      });
    } catch (e) {
      // The position does not move, so the next run tries again.
      const detail =
        e instanceof ExtractError ? e.message : e instanceof Error ? e.message : String(e);
      rows.push({ ...row, status: "failed", detail });
    }
  }
  return rows;
}
