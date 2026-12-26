import type { PrismaClient } from "@/generated/prisma/client";
import { isUniqueViolation } from "../db-errors";
import { REPORTS_PER_DAY, validateReport } from "./rules";

export type SubmitResult =
  | { ok: true }
  | { ok: false; reason: "invalid" | "not-found" | "already" | "limit"; message: string };

/**
 * Saves a report. Only a character's reply, in this player's own conversation, can be reported,
 * each reply once per player, and no more than a set number a day (so the report button cannot be used to flood).
 */
export async function submitReport({
  prisma,
  userId,
  messageId,
  reason,
  note,
  now = new Date(),
}: {
  prisma: PrismaClient;
  userId: string;
  messageId: string;
  reason: string;
  note: string;
  now?: Date;
}): Promise<SubmitResult> {
  const checked = validateReport(reason, note);
  if (!checked.ok) return { ok: false, reason: "invalid", message: checked.message };

  // The user id is part of the query, so another player's reply behaves as if it did not exist.
  const message = await prisma.message.findFirst({
    where: { id: messageId, role: "ASSISTANT", content: { not: "" }, conversation: { userId } },
    select: { id: true },
  });
  if (!message)
    return { ok: false, reason: "not-found", message: "That reply is no longer there." };

  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const recent = await prisma.report.count({ where: { userId, createdAt: { gte: since } } });
  if (recent >= REPORTS_PER_DAY) {
    return {
      ok: false,
      reason: "limit",
      message: "You have sent a lot of reports today. Please try again tomorrow.",
    };
  }

  try {
    await prisma.report.create({
      data: { userId, messageId, reason: checked.reason, note: checked.note },
    });
  } catch (error) {
    if (isUniqueViolation(error))
      return {
        ok: false,
        reason: "already",
        message: "You already reported this reply. Thank you.",
      };
    throw error;
  }
  return { ok: true };
}
