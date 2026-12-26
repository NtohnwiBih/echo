import "dotenv/config";
import { deleteAccount } from "../src/lib/account/delete";
import { prisma } from "../src/lib/prisma";
import { REPORTS_PER_DAY } from "../src/lib/report/rules";
import { submitReport } from "../src/lib/report/submit";

/** Checks who can report what, that reports are limited, and that deleting an account removes them. */
const [A, B, C] = ["report-test-a", "report-test-b", "report-test-c"];

async function main(): Promise<number> {
  const mira = await prisma.character.findUnique({ where: { slug: "mira" } });
  if (!mira) throw new Error("character not found: run the seed first");

  let failures = 0;
  const check = (label: string, ok: boolean, detail = "") => {
    if (!ok) failures++;
    console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` (${detail})` : ""}`);
  };

  const conversationFor = (userId: string) =>
    prisma.conversation.create({ data: { userId, characterId: mira.id } });
  const say = (conversationId: string, role: "USER" | "ASSISTANT", content: string) =>
    prisma.message.create({ data: { conversationId, role, content } });

  try {
    for (const id of [A, B, C]) await prisma.user.create({ data: { id, name: id } });

    const convA = await conversationFor(A);
    const question = await say(convA.id, "USER", "A question.");
    const reply = await say(convA.id, "ASSISTANT", "A reply.");
    const empty = await say(convA.id, "ASSISTANT", "");
    const convB = await conversationFor(B);
    const replyB = await say(convB.id, "ASSISTANT", "Another reply.");

    const report = (userId: string, messageId: string, reason = "invented", note = "") =>
      submitReport({ prisma, userId, messageId, reason, note });

    const first = await report(A, reply.id, "invented", "  It made   up a café. ");
    check("a player can report a reply in their own conversation", first.ok);
    const row = await prisma.report.findFirst({ where: { userId: A } });
    check(
      "the reason and a tidied note are saved",
      row?.reason === "invented" && row.note === "It made up a café.",
    );

    const again = await report(A, reply.id);
    check("the same reply cannot be reported twice", !again.ok && again.reason === "already");

    const stolen = await report(B, reply.id);
    check("another player cannot report this reply", !stolen.ok && stolen.reason === "not-found");
    check("a player's own message cannot be reported", (await report(A, question.id)).ok === false);
    check("an empty reply cannot be reported", (await report(A, empty.id)).ok === false);

    const unknown = await report(A, replyB.id);
    check(
      "a reply in someone else's conversation cannot be reported",
      !unknown.ok && unknown.reason === "not-found",
    );

    const badReason = await report(A, reply.id, "spam");
    check("an unknown reason is refused", !badReason.ok && badReason.reason === "invalid");
    const needsNote = await submitReport({
      prisma,
      userId: C,
      messageId: "missing",
      reason: "other",
      note: "",
    });
    check("'something else' needs a note", !needsNote.ok && needsNote.reason === "invalid");

    // Reports per day are limited.
    const convC = await conversationFor(C);
    const many = [];
    for (let i = 0; i <= REPORTS_PER_DAY; i++)
      many.push(await say(convC.id, "ASSISTANT", `Reply ${i}`));
    let accepted = 0;
    for (const message of many.slice(0, REPORTS_PER_DAY))
      if ((await report(C, message.id)).ok) accepted++;
    const over = await report(C, many[REPORTS_PER_DAY].id);
    check(
      "the daily limit is enforced",
      accepted === REPORTS_PER_DAY && !over.ok && over.reason === "limit",
      `${accepted} accepted`,
    );

    await deleteAccount(prisma, A);
    check(
      "deleting an account removes its reports",
      (await prisma.report.count({ where: { userId: A } })) === 0,
    );
    check(
      "another player's reports are untouched",
      (await prisma.report.count({ where: { userId: C } })) === REPORTS_PER_DAY,
    );
  } finally {
    for (const id of [A, B, C]) await deleteAccount(prisma, id).catch(() => undefined);
    await prisma.$disconnect();
  }
  return failures;
}

main()
  .then((failures) => {
    console.log(
      failures
        ? `\n${failures} failures`
        : "\nReports are scoped, limited and deleted with the account.",
    );
    process.exit(failures ? 1 : 0);
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
