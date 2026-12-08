import "dotenv/config";
import { resolve } from "node:path";
import { loadAllowed } from "../src/lib/content/allowed";
import { gatewayConfig } from "../src/lib/gateway/config";
import { createGateway } from "../src/lib/gateway/gateway";
import { createOllamaProvider } from "../src/lib/gateway/ollama";
import { prismaLogger } from "../src/lib/gateway/prisma-logger";
import { extractPending } from "../src/lib/memory/extract-job";
import { prisma } from "../src/lib/prisma";

/** Usage: npx tsx scripts/memory-watch.ts [quiet minutes, default 5]. Ctrl+C to stop. */
async function main() {
  const quietMinutes = Number(process.argv[2] ?? 5);
  if (Number.isNaN(quietMinutes)) throw new Error("quiet minutes must be a number");

  const allowed = await loadAllowed(resolve("content"));
  const gateway = createGateway({
    provider: createOllamaProvider(),
    log: prismaLogger,
    config: gatewayConfig,
  });

  process.on("SIGINT", async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  console.log(
    `Reading conversations that have been quiet for ${quietMinutes} minutes, checking every minute.`,
  );

  while (true) {
    const rows = await extractPending({
      prisma,
      gateway,
      quietMinutes,
      allowedNames: allowed.names,
    });
    const time = new Date().toLocaleTimeString();
    for (const row of rows) {
      if (row.status === "extracted") {
        console.log(
          `${time}  ...${row.conversationId.slice(-6)}  saved ${row.saved}, duplicates ${row.skipped}, dropped ${row.dropped.length}`,
        );
      } else if (row.status === "failed") {
        console.log(`${time}  ...${row.conversationId.slice(-6)}  failed: ${row.detail}`);
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 60_000));
  }
}

main().catch(async (e) => {
  console.error(e instanceof Error ? e.message : e);
  await prisma.$disconnect();
  process.exit(1);
});
