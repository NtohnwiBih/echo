import "dotenv/config";
import { prisma } from "../src/lib/prisma";

/** Usage: npx tsx scripts/reports-list.ts [--close <report id>] */
async function main() {
  const argv = process.argv.slice(2);
  const closeAt = argv.indexOf("--close");
  if (closeAt >= 0) {
    const id = argv[closeAt + 1];
    if (!id) throw new Error("--close needs a report id");
    await prisma.report.update({ where: { id }, data: { status: "closed" } });
    console.log(`Closed ${id}.`);
    return;
  }

  const reports = await prisma.report.findMany({
    where: { status: "open" },
    orderBy: { createdAt: "desc" },
    take: 25,
    include: {
      message: {
        include: { conversation: { include: { character: { select: { name: true } } } } },
      },
    },
  });
  if (reports.length === 0) return console.log("No open reports.");

  for (const report of reports) {
    const before = await prisma.message.findFirst({
      where: {
        conversationId: report.message.conversationId,
        role: "USER",
        createdAt: { lt: report.message.createdAt },
      },
      orderBy: { createdAt: "desc" },
      select: { content: true },
    });
    console.log(
      `${report.id}  ${report.createdAt.toISOString().slice(0, 16)}  ${report.reason}  ${report.message.conversation.character.name}`,
    );
    if (report.note) console.log(`  note:   ${report.note}`);
    console.log(`  player: ${(before?.content ?? "").slice(0, 160)}`);
    console.log(`  reply:  ${report.message.content.slice(0, 300)}\n`);
  }
  console.log(`${reports.length} open. Close one with: npm run reports -- --close <id>`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
