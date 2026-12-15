import type { ChatMessage } from "../gateway/types";
import { prisma } from "../prisma";
import type { UiMessage } from "./state";
import { getStory } from "./stories";

/** How many earlier messages go into the prompt. */
export const HISTORY_WINDOW = 4;

/** How many messages the chat page shows when it opens. */
export const THREAD_PAGE = 60;

/**
 * Returns the id of the conversation to use. With a requested id, the conversation must
 * belong to this user and this character, otherwise null: that check keeps one user out
 * of another's conversations. Without one, the latest conversation with this character
 * continues, like a messaging thread, and a new one starts only the first time. A new
 * conversation begins with the character's opening words, saved as its first message.
 */
export async function resolveConversation(args: {
  userId: string;
  characterId: string;
  requestedId?: string;
}): Promise<string | null> {
  const { userId, characterId, requestedId } = args;

  if (requestedId) {
    const found = await prisma.conversation.findFirst({
      where: { id: requestedId, userId, characterId },
      select: { id: true },
    });
    return found?.id ?? null;
  }

  const latest = await prisma.conversation.findFirst({
    where: { userId, characterId },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (latest) return latest.id;

  const created = await prisma.conversation.create({
    data: { userId, characterId },
    select: { id: true },
  });
  const character = await prisma.character.findUnique({
    where: { id: characterId },
    select: { slug: true },
  });
  const opening = character ? getStory(character.slug)?.opening : undefined;
  if (opening) {
    await prisma.message.create({
      data: { conversationId: created.id, role: "ASSISTANT", content: opening },
    });
  }
  return created.id;
}

/** The most recent messages, oldest first. Empty replies (aborted before any text) are skipped. */
export async function loadHistory(
  conversationId: string,
  take = HISTORY_WINDOW,
): Promise<ChatMessage[]> {
  const recent = await prisma.message.findMany({
    where: { conversationId, content: { not: "" } },
    orderBy: { createdAt: "desc" },
    take,
  });
  return recent.reverse().map((m): ChatMessage => ({
    role: m.role === "USER" ? "user" : "assistant",
    content: m.content,
  }));
}

/** What the chat page shows when it opens: the latest conversation with this character, oldest message first. */
export async function loadThread(
  userId: string,
  characterId: string,
  take = THREAD_PAGE,
): Promise<{ conversationId: string | null; messages: UiMessage[] }> {
  const conversation = await prisma.conversation.findFirst({
    where: { userId, characterId },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (!conversation) return { conversationId: null, messages: [] };

  const rows = await prisma.message.findMany({
    where: { conversationId: conversation.id, content: { not: "" } }, // a reply still being written is skipped
    orderBy: { createdAt: "desc" },
    take,
  });
  return {
    conversationId: conversation.id,
    messages: rows.reverse().map((m): UiMessage => ({
      id: m.id,
      role: m.role === "USER" ? "user" : "assistant",
      text: m.content,
    })),
  };
}
