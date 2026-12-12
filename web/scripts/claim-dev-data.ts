import "dotenv/config";
import { DEV_USER_ID } from "../src/lib/chat/dev-user";
import { prisma } from "../src/lib/prisma";

/**
 * Usage: npx tsx scripts/claim-dev-data.ts you@example.com [--apply]
 * Moves the dev user's conversations and memories to a real account. Without --apply it only counts them.
 */
async function main() {
  const [email] = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
  const apply = process.argv.includes("--apply");
  if (!email) throw new Error("usage: claim-dev-data.ts <your email> [--apply]");

  const target = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
  });
  if (!target) throw new Error(`no account with the email ${email}: sign in once first`);
  if (target.id === DEV_USER_ID) throw new Error("that is the dev user");

  const conversations = await prisma.conversation.count({ where: { userId: DEV_USER_ID } });
  const memories = await prisma.memory.count({ where: { userId: DEV_USER_ID } });
  console.log(`The dev user has ${conversations} conversations and ${memories} memories.`);
  console.log(`Target account: ${target.email} (${target.id}).`);

  if (!apply) {
    console.log("Dry run. Add --apply to move them.");
    return;
  }
  // Both moves happen together or not at all.
  const [movedConversations, movedMemories] = await prisma.$transaction([
    prisma.conversation.updateMany({ where: { userId: DEV_USER_ID }, data: { userId: target.id } }),
    prisma.memory.updateMany({ where: { userId: DEV_USER_ID }, data: { userId: target.id } }),
  ]);
  console.log(
    `Moved ${movedConversations.count} conversations and ${movedMemories.count} memories.`,
  );
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
