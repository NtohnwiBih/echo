import "dotenv/config";
import { gatewayConfig } from "../src/lib/gateway/config";
import { createGateway } from "../src/lib/gateway/gateway";
import { createOllamaProvider } from "../src/lib/gateway/ollama";
import { prismaLogger } from "../src/lib/gateway/prisma-logger";
import { extractPending } from "../src/lib/memory/extract-job";
import { prisma } from "../src/lib/prisma";
import { resolve } from "node:path";
import { loadAllowed } from "../src/lib/content/allowed";

/** Usage: npx tsx scripts/memory-extract.ts [--quiet minutes]   (default 5; use 0 to test) */

async function main() {
  const flag = process.argv.indexOf("--quiet");
  const quietMinutes = flag >= 0 ? Number(process.argv[flag + 1]) : 5;
  if (Number.isNaN(quietMinutes)) throw new Error("--quiet needs a number of minutes");
  const allowed = await loadAllowed(resolve("content"));

  const gateway = createGateway({
    provider: createOllamaProvider(),
    log: prismaLogger,
    config: gatewayConfig,
  });

  const started = performance.now();
  const rows = await extractPending({ prisma, gateway, quietMinutes, allowedNames: allowed.names });
  const seconds = ((performance.now() - started) / 1000).toFixed(1);

  for (const row of rows) {
    console.log(
      `${row.conversationId}  ${row.status}  saved ${row.saved}, skipped as duplicates ${row.skipped}${row.detail ? `  (${row.detail})` : ""}`,
    );

    for (const text of row.dropped) {
      console.log(`    dropped: ${text}`);
    }
  }
  console.log(
    `\n${rows.length} conversations checked in ${seconds} s (quiet time ${quietMinutes} min)`,
  );

  const recent = await prisma.memory.findMany({
    where: { status: "active" },
    orderBy: { createdAt: "desc" },
    take: 12,
    select: { type: true, importance: true, content: true },
  });
  console.log("\nNewest memories");
  for (const m of recent) console.log(`  [${m.type}, ${m.importance}] ${m.content}`);

  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e instanceof Error ? e.message : e);
  await prisma.$disconnect();
  process.exit(1);
});
