import type { PrismaClient } from "@/generated/prisma/client";
import { gatewayConfig } from "../gateway/config";
import { ExtractError, type Gateway } from "../gateway/gateway";
import { buildExtractionMessages, EXTRACTION_PROMPT_VERSION } from "./extract-prompt";
import { isQuiet, newMessages, toTranscript, type StoredMessage } from "./pending";
import { MAX_NEW_PER_RUN, refineMemories } from "./pipeline";
import { extractedMemorySchema } from "./schema";
import { saveMemories } from "./store";

export type JobRow = {
  conversationId: string;
  status: "extracted" | "waiting" | "nothing-new" | "failed";
  saved: number;
  skipped: number;
  dropped: string[];
  detail?: string;
};

/**
 * Reads conversations that have gone quiet and saves what the player told the character, keeping
 * only the most important few. Safe to run again and again: a conversation is only read past the
 * last message already read, and the position only moves on success.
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
    orderBy: { createdAt: "desc" }, // the latest conversations: a long thread stays near the top
    take: 50, // plenty for a closed beta; a real queue replaces this later
  });

  // The alias each player chose, so a name memory that only repeats it is not saved.
  const aliases = new Map(
    (
      await prisma.profile.findMany({
        where: { userId: { in: [...new Set(conversations.map((c) => c.userId))] } },
        select: { userId: true, alias: true },
      })
    ).map((profile): [string, string] => [profile.userId, profile.alias]),
  );

  const rows: JobRow[] = [];

  for (const conversation of conversations) {
    const messages: StoredMessage[] = conversation.messages.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      createdAt: m.createdAt,
    }));
    const fresh = newMessages(messages, conversation.extractedThrough);
    const row = { conversationId: conversation.id, saved: 0, skipped: 0, dropped: [] as string[] };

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
      const { kept, dropped } = await refineMemories({
        gateway,
        memories,
        transcript: toTranscript(fresh),
        characterName: conversation.character.name,
        allowedNames,
        knownAlias: aliases.get(conversation.userId),
        maxKept: MAX_NEW_PER_RUN,
      });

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
      rows.push({ ...row, ...result, dropped, status: "extracted" });
    } catch (e) {
      // The position does not move, so the next run tries again.
      const detail =
        e instanceof ExtractError ? e.message : e instanceof Error ? e.message : String(e);
      rows.push({ ...row, status: "failed", detail });
    }
  }
  return rows;
}
