import "dotenv/config";
import { DEV_USER_ID } from "../src/lib/chat/dev-user";
import { HUMAN_VERSION } from "../src/lib/memory/manage";
import { planTidy } from "../src/lib/memory/tidy";
import { prisma } from "../src/lib/prisma";

/**
 * Usage: npx tsx scripts/memory-tidy.ts [--apply]
 * Without --apply it only shows what it would do. Never touches memories the player edited.
 */
async function main() {
  const apply = process.argv.includes("--apply");
  const rows = await prisma.memory.findMany({
    where: { userId: DEV_USER_ID, status: "active" },
    orderBy: { createdAt: "asc" },
  });
  const plan = planTidy(
    rows.map((r) => ({
      id: r.id,
      type: r.type,
      content: r.content,
      importance: r.importance,
      createdAt: r.createdAt,
      edited: r.extractPromptVersion === HUMAN_VERSION,
    })),
  );

  console.log(`${rows.length} memories checked.\n`);
  for (const item of plan.remove) {
    console.log(`  REMOVE  ${item.content.slice(0, 64).padEnd(64)}  ${item.reason.slice(0, 60)}`);
  }
  for (const item of plan.update) {
    const old = rows.find((r) => r.id === item.id);
    console.log(
      `  UPDATE  ${(old?.content ?? "").slice(0, 64).padEnd(64)}  ${old?.type}/${old?.importance} -> ${item.type}/${item.importance}`,
    );
  }
  console.log(
    `\n${plan.remove.length} to remove, ${plan.update.length} to update, ${rows.length - plan.remove.length} left.`,
  );

  if (!apply) {
    console.log("Dry run. Add --apply to make these changes.");
  } else {
    await prisma.memory.deleteMany({
      where: { id: { in: plan.remove.map((r) => r.id) }, userId: DEV_USER_ID },
    });
    for (const item of plan.update) {
      await prisma.memory.updateMany({
        where: { id: item.id, userId: DEV_USER_ID },
        data: { type: item.type, importance: item.importance },
      });
    }
    console.log("Done.");
  }
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e instanceof Error ? e.message : e);
  await prisma.$disconnect();
  process.exit(1);
});
