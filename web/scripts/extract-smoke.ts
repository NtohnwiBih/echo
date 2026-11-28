import "dotenv/config";
import { gatewayConfig } from "../src/lib/gateway/config";
import { createGateway } from "../src/lib/gateway/gateway";
import { createOllamaProvider } from "../src/lib/gateway/ollama";
import { prismaLogger } from "../src/lib/gateway/prisma-logger";
import {
  buildExtractionMessages,
  EXTRACTION_PROMPT_VERSION,
} from "../src/lib/memory/extract-prompt";
import { extractedMemorySchema } from "../src/lib/memory/schema";
import { prisma } from "../src/lib/prisma";

const transcript = [
  {
    speaker: "player",
    text: "Hey Mira. I'm back. My brother Daniel finally got out of the hospital yesterday.",
  },
  {
    speaker: "character",
    text: "I'm glad he's recovering. You said he works at the docks, right?",
  },
  { speaker: "player", text: "No, that's my cousin. Daniel is a nurse." },
  { speaker: "character", text: "Noted. I'll stop mixing them up." },
  {
    speaker: "player",
    text: "I prefer working alone on cases. I'm bad with partners. Also, I promised my sister Lena I'd visit her on Friday.",
  },
  { speaker: "character", text: "Then we should finish the station lead before Friday." },
  {
    speaker: "player",
    text: "Fine. Oh, and I'm allergic to cats, so don't send me anywhere near the Whiskers cafe.",
  },
] as const;

async function main() {
  const gateway = createGateway({
    provider: createOllamaProvider(),
    log: prismaLogger,
    config: gatewayConfig,
  });

  const started = performance.now();
  const { memories } = await gateway.extractJSON({
    schema: extractedMemorySchema,
    messages: buildExtractionMessages({ characterName: "Mira", transcript: [...transcript] }),
  });
  const seconds = ((performance.now() - started) / 1000).toFixed(1);

  console.log(
    `Extraction prompt v${EXTRACTION_PROMPT_VERSION}, model ${gatewayConfig.models.extract}, ${seconds} s\n`,
  );
  for (const m of memories) console.log(`  [${m.type}, ${m.importance}] ${m.content}`);

  const has = (test: (m: (typeof memories)[number]) => boolean) => memories.some(test);
  const text = (m: { content: string }) => m.content.toLowerCase();
  const checks: [string, boolean][] = [
    ["Daniel is a nurse", has((m) => text(m).includes("daniel") && text(m).includes("nurse"))],
    [
      "Daniel left the hospital (an event)",
      has((m) => m.type === "event" && /hospital|released|discharged/.test(text(m))),
    ],
    [
      "prefers working alone (a preference)",
      has((m) => m.type === "preference" && /alone|partner/.test(text(m))),
    ],
    [
      "promised to visit Lena (a promise)",
      has((m) => m.type === "promise" && text(m).includes("lena")),
    ],
    [
      "allergic to cats (importance 4 or more)",
      has((m) => /allerg/.test(text(m)) && text(m).includes("cat") && m.importance >= 4),
    ],
    [
      "docks belong to the cousin, not Daniel",
      has((m) => text(m).includes("cousin") && text(m).includes("dock")) &&
        !has((m) => text(m).includes("daniel") && text(m).includes("dock")),
    ],
  ];

  console.log("\nChecks");
  for (const [label, ok] of checks) console.log(`  ${ok ? "pass" : "FAIL"}  ${label}`);
  console.log(
    `\n${checks.filter(([, ok]) => ok).length}/${checks.length} passed (earlier prompt, llama3.1:8b: 6 of 6 content checks, allergy typed as a preference with importance 1)`,
  );

  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e instanceof Error ? e.message : e);
  await prisma.$disconnect();
  process.exit(1);
});
