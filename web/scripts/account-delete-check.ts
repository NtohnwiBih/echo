import "dotenv/config";
import { deleteAccount } from "../src/lib/account/delete";
import { prisma } from "../src/lib/prisma";

const [A, B] = ["delete-test-a", "delete-test-b"];

/** Everything one person owns, counted. */
async function counts(userId: string) {
  const [user, profile, sessions, accounts, conversations, messages, memories, reports] =
    await Promise.all([
      prisma.user.count({ where: { id: userId } }),
      prisma.profile.count({ where: { userId } }),
      prisma.session.count({ where: { userId } }),
      prisma.account.count({ where: { userId } }),
      prisma.conversation.count({ where: { userId } }),
      prisma.message.count({ where: { conversation: { userId } } }),
      prisma.memory.count({ where: { userId } }),
      prisma.report.count({ where: { userId } }),
    ]);
  return { user, profile, sessions, accounts, conversations, messages, memories, reports };
}

async function seed(userId: string, characterId: string) {
  await prisma.user.create({ data: { id: userId, name: userId } });
  await prisma.profile.create({
    data: {
      userId,
      alias: userId.replace(/-/g, "_"),
      aliasKey: userId,
      birthYear: 1990,
      adultConfirmedAt: new Date(),
    },
  });
  await prisma.session.create({
    data: {
      id: `${userId}-s`,
      token: `${userId}-token`,
      userId,
      expiresAt: new Date(Date.now() + 86_400_000),
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  });
  await prisma.account.create({
    data: {
      id: `${userId}-a`,
      accountId: userId,
      providerId: "google",
      userId,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  });
  const conversation = await prisma.conversation.create({ data: { userId, characterId } });
  const first = await prisma.message.create({
    data: { conversationId: conversation.id, role: "USER", content: "hello" },
  });
  const reply = await prisma.message.create({
    data: { conversationId: conversation.id, role: "ASSISTANT", content: "hi" },
  });
  await prisma.memory.create({
    data: {
      userId,
      characterId,
      type: "fact",
      content: "The player likes tea.",
      importance: 3,
      extractPromptVersion: 0,
      embedModel: "test",
    },
  });
  await prisma.report.create({
    data: { userId, messageId: reply.id, reason: "other", note: "test" },
  });
  await prisma.modelCall.create({
    data: { task: "chat", model: "delete-test-model", totalMs: 1, messageId: first.id },
  });
}

async function main(): Promise<number> {
  const mira = await prisma.character.findUnique({ where: { slug: "mira" } });
  if (!mira) throw new Error("character not found: run the seed first");

  let failures = 0;
  const check = (label: string, ok: boolean, detail = "") => {
    if (!ok) failures++;
    console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` (${detail})` : ""}`);
  };

  try {
    await seed(A, mira.id);
    await seed(B, mira.id);
    const beforeB = await counts(B);
    const seeded = await counts(A);
    check(
      "both people start with data in every table",
      Object.values(seeded).every((n) => n >= 1) && Object.values(beforeB).every((n) => n >= 1),
      JSON.stringify(seeded),
    );

    const result = await deleteAccount(prisma, A);
    check(
      "the deletion reports what it removed",
      result.messages === 2 && result.conversations === 1 && result.memories === 1,
      JSON.stringify(result),
    );

    const afterA = await counts(A);
    check(
      "nothing of A is left in any table",
      Object.values(afterA).every((n) => n === 0),
      JSON.stringify(afterA),
    );
    check("B is untouched", JSON.stringify(await counts(B)) === JSON.stringify(beforeB));

    const calls = await prisma.modelCall.findMany({
      where: { model: "delete-test-model" },
      select: { messageId: true },
    });
    check(
      "call logs stay, with no link to a message",
      calls.length === 2 && calls.filter((c) => c.messageId === null).length === 1,
      `${calls.length} logs`,
    );

    const again = await deleteAccount(prisma, A);
    check(
      "deleting twice is harmless",
      again.messages === 0 && again.conversations === 0 && again.memories === 0,
    );

    // A new table that holds a userId must be added to the deletion, or it would leak data.
    const tables = await prisma.$queryRaw<{ table_name: string }[]>`
      SELECT table_name FROM information_schema.columns WHERE column_name = 'userId' AND table_schema = 'public'`;
    const handled = new Set(["Conversation", "Memory", "Profile", "Session", "Account", "Report"]);
    const forgotten = tables.map((t) => t.table_name).filter((name) => !handled.has(name));
    check(
      "every table that holds a userId is covered by the deletion",
      forgotten.length === 0,
      forgotten.join(", ") || "none forgotten",
    );
  } finally {
    await deleteAccount(prisma, A).catch(() => undefined);
    await deleteAccount(prisma, B).catch(() => undefined);
    await prisma.modelCall.deleteMany({ where: { model: "delete-test-model" } });
    await prisma.$disconnect();
  }
  return failures;
}

main()
  .then((failures) => {
    console.log(
      failures
        ? `\n${failures} failures`
        : "\nAccount deletion removes everything and touches nobody else.",
    );
    process.exit(failures ? 1 : 0);
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
