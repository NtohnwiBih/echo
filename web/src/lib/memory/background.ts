import { resolve } from "node:path";
import { msSinceChat } from "../activity";
import { loadAllowed } from "../content/allowed";
import { gatewayConfig } from "../gateway/config";
import { createGateway } from "../gateway/gateway";
import { createOllamaProvider } from "../gateway/ollama";
import { prismaLogger } from "../gateway/prisma-logger";
import { prisma } from "../prisma";
import { extractPending } from "./extract-job";

const shared = globalThis as typeof globalThis & { __echoMemoryJobStarted?: boolean };

/**
 * Reads conversations that have gone quiet and saves what the player told the character.
 * Set MEMORY_JOB=off to disable it, and MEMORY_QUIET_MINUTES to change the wait (default 5).
 */
export function startMemoryJob({ everyMs = 60_000, chatIdleMs = 20_000 } = {}): void {
  if (shared.__echoMemoryJobStarted || process.env.MEMORY_JOB === "off") return;
  shared.__echoMemoryJobStarted = true; // a hot reload must not start a second copy

  const quietMinutes = Number(process.env.MEMORY_QUIET_MINUTES ?? 5);
  const gateway = createGateway({
    provider: createOllamaProvider(),
    log: prismaLogger,
    config: gatewayConfig,
  });
  let running = false;
  let allowedNames: Set<string> | undefined;

  async function tick() {
    if (running || msSinceChat() < chatIdleMs) return;
    running = true;
    try {
      allowedNames ??= (await loadAllowed(resolve("content"))).names;
      const rows = await extractPending({ prisma, gateway, quietMinutes, allowedNames });
      for (const row of rows) {
        if (row.status === "extracted" || row.status === "failed") {
          console.log(
            `[memory] ...${row.conversationId.slice(-6)} ${row.status}: saved ${row.saved}, duplicates ${row.skipped}, dropped ${row.dropped.length}${row.detail ? ` (${row.detail})` : ""}`,
          );
        }
      }
    } catch (error) {
      console.error("[memory] job failed", error);
    } finally {
      running = false;
    }
  }

  const timer = setInterval(() => void tick(), everyMs);
  timer.unref?.(); // never keeps the server alive on its own
  console.log(
    `[memory] background job on: every ${everyMs / 1000} s, quiet time ${quietMinutes} min`,
  );
}
