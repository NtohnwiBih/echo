import "dotenv/config";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { loadAllowed } from "../src/lib/content/allowed";
import { gatewayConfig } from "../src/lib/gateway/config";
import { createGateway } from "../src/lib/gateway/gateway";
import { createOllamaProvider } from "../src/lib/gateway/ollama";
import {
  buildExtractionMessages,
  DEFAULT_EXTRACTION_PROMPT,
} from "../src/lib/memory/extract-prompt";
import { toTranscript } from "../src/lib/memory/pending";
import { MAX_NEW_PER_RUN, refineMemories } from "../src/lib/memory/pipeline";
import { extractedMemorySchema } from "../src/lib/memory/schema";
import { prisma } from "../src/lib/prisma";

/**
 * Re-reads one real conversation and shows what the model extracts and what each rule does with it.
 * Saves nothing. Usage: npx tsx scripts/memory-explain.ts <email> [conversation id ending] [--prompt file] [--no-verify]
 */
function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / Math.sqrt(na * nb);
}

async function main() {
  const argv = process.argv.slice(2);
  const promptAt = argv.indexOf("--prompt");
  const skip = promptAt >= 0 ? promptAt + 1 : -1;
  const [email, suffix] = argv.filter((arg, i) => !arg.startsWith("--") && i !== skip);
  if (!email)
    throw new Error(
      "usage: memory-explain.ts <email> [conversation id ending] [--prompt file] [--no-verify]",
    );

  const template =
    promptAt >= 0
      ? (await readFile(resolve(argv[promptAt + 1]), "utf8")).trim()
      : DEFAULT_EXTRACTION_PROMPT;
  const verify = !argv.includes("--no-verify");

  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
  });
  if (!user) throw new Error(`no account with the email ${email}`);
  const conversation = await prisma.conversation.findFirst({
    where: { userId: user.id, ...(suffix ? { id: { endsWith: suffix } } : {}) },
    orderBy: { createdAt: "desc" },
    include: { character: { select: { name: true } }, messages: { orderBy: { createdAt: "asc" } } },
  });
  if (!conversation) throw new Error("no such conversation");
  const profile = await prisma.profile.findUnique({
    where: { userId: user.id },
    select: { alias: true },
  });

  const gateway = createGateway({
    provider: createOllamaProvider(),
    log: () => {},
    config: gatewayConfig,
  });
  const transcript = toTranscript(
    conversation.messages
      .filter((m) => m.content.trim() !== "")
      .map((m) => ({ id: m.id, role: m.role, content: m.content, createdAt: m.createdAt })),
  );

  console.log(
    `Conversation ...${conversation.id.slice(-6)} with ${conversation.character.name}, ${transcript.length} messages\n`,
  );
  console.log("What the player said:");
  transcript
    .filter((line) => line.speaker === "player")
    .forEach((line, i) => console.log(`  ${i + 1}. ${line.text.slice(0, 110)}`));

  const started = performance.now();
  const { memories } = await gateway.extractJSON({
    schema: extractedMemorySchema,
    messages: buildExtractionMessages({
      characterName: conversation.character.name,
      transcript,
      template,
    }),
  });
  console.log(
    `\nThe model extracted ${memories.length} (${((performance.now() - started) / 1000).toFixed(0)} s):`,
  );
  memories.forEach((m) => console.log(`  [${m.type}, ${m.importance}] ${m.content}`));

  const allowed = await loadAllowed(resolve("content"));
  const { kept, dropped } = await refineMemories({
    gateway,
    memories,
    transcript,
    characterName: conversation.character.name,
    allowedNames: allowed.names,
    knownAlias: profile?.alias,
    maxKept: MAX_NEW_PER_RUN,
    verify,
  });

  console.log(`\nKept ${kept.length}${verify ? "" : " (verifier skipped)"}:`);
  kept.forEach((m) => console.log(`  [${m.type}, ${m.importance}] ${m.content}`));
  console.log(`\nDropped ${dropped.length}:`);
  dropped.forEach((reason) => console.log(`  ${reason}`));

  // How close the extracted memories are in meaning: where a duplicate threshold would have to sit.
  if (memories.length > 1) {
    const vectors = await gateway.embedDocuments(memories.map((m) => m.content));
    const pairs: { sim: number; a: string; b: string }[] = [];
    for (let i = 0; i < memories.length; i++) {
      for (let j = i + 1; j < memories.length; j++) {
        pairs.push({
          sim: cosine(vectors[i], vectors[j]),
          a: memories[i].content,
          b: memories[j].content,
        });
      }
    }
    console.log("\nClosest pairs among what the model extracted:");
    pairs
      .sort((x, y) => y.sim - x.sim)
      .slice(0, 6)
      .forEach((p) =>
        console.log(`  ${p.sim.toFixed(2)}  ${p.a.slice(0, 48)}  |  ${p.b.slice(0, 48)}`),
      );
  }
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error instanceof Error ? error.message : error);
  await prisma.$disconnect();
  process.exit(1);
});
