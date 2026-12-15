import "dotenv/config";
import { devUserId } from "../src/lib/user-lookup";
import { gatewayConfig } from "../src/lib/gateway/config";
import { createGateway } from "../src/lib/gateway/gateway";
import { createOllamaProvider } from "../src/lib/gateway/ollama";
import {
  MEMORY_RETRIEVAL,
  pickMemories,
  searchMemories,
  touchesHealth,
} from "../src/lib/memory/retrieve";
import { prisma } from "../src/lib/prisma";

/** Usage: npx tsx scripts/probe-memory.ts [character slug]. A * marks a memory that would be used. */
const QUESTIONS = [
  "What is my name?",
  "Do you remember who my brother is?",
  "What do you know about my family?",
  "Can you recommend a café? I can't be around cats.",
  "What do I do for a living?",
  "How old am I?",
  "Where is the Glassline?",
  "Who leads the Council?",
  "What's my favourite food?",
];

async function main() {
  const userId = await devUserId(prisma);
  const slug = process.argv[2] ?? "mira";
  const character = await prisma.character.findUnique({ where: { slug } });
  if (!character) throw new Error(`character not found: ${slug}`);
  const gateway = createGateway({
    provider: createOllamaProvider(),
    log: () => {},
    config: gatewayConfig,
  });

  for (const question of QUESTIONS) {
    const found = await searchMemories({
      prisma,
      gateway,
      userId,
      characterId: character.id,
      question,
    });
    const picked = new Set(
      pickMemories(found, MEMORY_RETRIEVAL, touchesHealth(question)).map((m) => m.id),
    );
    console.log(`\n${question}`);
    for (const m of found.slice(0, 4)) {
      console.log(
        `  ${picked.has(m.id) ? "*" : " "} ${m.score.toFixed(2)}  ${m.content.slice(0, 70)}`,
      );
    }
  }
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e instanceof Error ? e.message : e);
  await prisma.$disconnect();
  process.exit(1);
});
