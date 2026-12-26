"use server";

import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/session";
import { submitReport } from "./submit";
import type { ReportActionResult } from "./types";

const FAILED = { ok: false, message: "Something went wrong. Please try again." } as const;

export async function reportMessageAction(
  messageId: string,
  reason: string,
  note: string,
): Promise<ReportActionResult> {
  const user = await getUser(); // the id never comes from the browser
  if (!user) return { ok: false, message: "Please sign in again." };
  if (typeof messageId !== "string" || messageId.length === 0 || messageId.length > 100)
    return FAILED;
  try {
    const result = await submitReport({
      prisma,
      userId: user.id,
      messageId,
      reason: String(reason),
      note: String(note ?? ""),
    });
    return result.ok ? { ok: true } : { ok: false, message: result.message };
  } catch (error) {
    console.error("reportMessageAction", error);
    return FAILED;
  }
}
