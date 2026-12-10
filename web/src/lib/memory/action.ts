"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { DEV_USER_ID } from "@/lib/chat/dev-user";
import { gatewayConfig } from "@/lib/gateway/config";
import { createGateway } from "@/lib/gateway/gateway";
import { createOllamaProvider } from "@/lib/gateway/ollama";
import { prismaLogger } from "@/lib/gateway/prisma-logger";
import type { ActionResult } from "@/lib/memory/action-types";
import {
  deleteMemoriesOf,
  deleteMemory,
  memoryContentSchema,
  updateMemory,
} from "@/lib/memory/manage";
import { prisma } from "@/lib/prisma";

// A client can send anything to a server action, so every argument is checked.
const idSchema = z.string().min(1).max(100);
const slugSchema = z.string().regex(/^[a-z0-9-]{1,40}$/);

const gateway = createGateway({
  provider: createOllamaProvider(),
  log: prismaLogger,
  config: gatewayConfig,
});

const FAILED = { ok: false, message: "Something went wrong. Please try again." } as const;

export async function deleteMemoryAction(id: string): Promise<ActionResult> {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return FAILED;
  try {
    const deleted = await deleteMemory(prisma, DEV_USER_ID, parsed.data);
    if (!deleted) return { ok: false, message: "That memory is already gone." };
    revalidatePath("/memories");
    return { ok: true };
  } catch (error) {
    console.error("deleteMemoryAction", error);
    return FAILED;
  }
}

export async function updateMemoryAction(id: string, content: string): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success || typeof content !== "string") return FAILED;
  try {
    const result = await updateMemory({
      prisma,
      gateway,
      userId: DEV_USER_ID,
      id: parsedId.data,
      content,
    });
    if (!result.ok) {
      return {
        ok: false,
        message:
          result.reason === "invalid"
            ? (result.message ?? "That does not look right.")
            : "That memory is already gone.",
      };
    }
    revalidatePath("/memories");
    return { ok: true, content: memoryContentSchema.parse(content) };
  } catch (error) {
    console.error("updateMemoryAction", error);
    return FAILED;
  }
}

export async function deleteAllAction(slug: string): Promise<ActionResult> {
  const parsed = slugSchema.safeParse(slug);
  if (!parsed.success) return FAILED;
  try {
    const count = await deleteMemoriesOf(prisma, DEV_USER_ID, parsed.data);
    revalidatePath("/memories");
    return { ok: true, count };
  } catch (error) {
    console.error("deleteAllAction", error);
    return FAILED;
  }
}
