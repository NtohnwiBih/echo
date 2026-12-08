import "dotenv/config";
import { resolve } from "node:path";
import { loadAllowed } from "../src/lib/content/allowed";
import { checkReply, hasFlags } from "../src/lib/evals/reply-check";
import { prisma } from "../src/lib/prisma";
import { makesHealthClaim } from "@/lib/evals/style";

/**
 * Checks the stored replies of real conversations for invented names and numbers.
 * Usage: npx tsx scripts/reply-flags.ts [number of conversations]   (default 5, newest first)
 *
 * It catches capitalised names and numbers only. Plain-word inventions (an
 * invented view from a flat, "the owner knows me") need a human or a judge.
 */
async function main() {
  const take = Number(process.argv[2] ?? 5);
  const allowed = await loadAllowed(resolve("content"));

  const conversations = await prisma.conversation.findMany({
    orderBy: { createdAt: "desc" },
    take,
    include: {
      character: { select: { name: true } },
      messages: { orderBy: { createdAt: "asc" } },
    },
  });

  let checked = 0;
  let flagged = 0;
  const counts = new Map<string, number>();

  for (const conversation of conversations) {
    const playerSaid: string[] = [];
    for (const message of conversation.messages) {
      if (message.role === "USER") {
        playerSaid.push(message.content);
        continue;
      }
      if (!message.content.trim()) continue;

      checked++;
      const flags = checkReply(message.content, allowed, playerSaid);
      const claim = makesHealthClaim(message.content);
      if (!hasFlags(flags) && !claim) continue;

      flagged++;
      const words = [
        ...flags.names,
        ...flags.numbers,
        ...flags.numberWords,
        ...(claim ? ["HEALTH CLAIM"] : []),
      ];
      for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);

      const text = message.content;
      console.log(
        `${conversation.character.name} (${conversation.id.slice(-6)}): ${text.slice(0, 150)}${text.length > 150 ? "…" : ""}`,
      );
      console.log(`  flagged: ${words.join(", ")}\n`);
    }
  }

  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  console.log(`${flagged}/${checked} replies flagged across ${conversations.length} conversations`);
  if (top.length) console.log(`Most common: ${top.map(([w, n]) => `${w} (${n})`).join(", ")}`);

  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e instanceof Error ? e.message : e);
  await prisma.$disconnect();
  process.exit(1);
});
