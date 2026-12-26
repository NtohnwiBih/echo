import type { PrismaClient } from "@/generated/prisma/client";

export type DeletionCounts = { messages: number; conversations: number; memories: number };

/**
 * Deletes everything one account owns, in one transaction: either all of it goes or none of it.
 * Other people's data is never touched. Safe to run twice: the second time finds nothing.
 */
export async function deleteAccount(prisma: PrismaClient, userId: string): Promise<DeletionCounts> {
  return prisma.$transaction(async (tx) => {
    const messageIds = (
      await tx.message.findMany({ where: { conversation: { userId } }, select: { id: true } })
    ).map((message) => message.id);

    // Call logs hold no message text, but they point at messages. Let go of the pointer and keep the numbers.
    await tx.modelCall.updateMany({
      where: { messageId: { in: messageIds } },
      data: { messageId: null },
    });

    await tx.report.deleteMany({ where: { userId } });
    const messages = await tx.message.deleteMany({ where: { conversation: { userId } } });
    const conversations = await tx.conversation.deleteMany({ where: { userId } });
    const memories = await tx.memory.deleteMany({ where: { userId } });
    await tx.profile.deleteMany({ where: { userId } });
    await tx.session.deleteMany({ where: { userId } });
    await tx.account.deleteMany({ where: { userId } });
    await tx.user.deleteMany({ where: { id: userId } });

    return {
      messages: messages.count,
      conversations: conversations.count,
      memories: memories.count,
    };
  });
}
