import "dotenv/config";
import { deleteAccount } from "../src/lib/account/delete";
import { loadThread, resolveConversation } from "../src/lib/chat/conversations";
import { getStory } from "../src/lib/chat/stories";
import { prisma } from "../src/lib/prisma";

/** Checks that a conversation continues like a messaging thread, starts with the opening, and is private. */
const [A, B] = ["thread-test-a", "thread-test-b"];

async function main(): Promise<number> {
  const mira = await prisma.character.findUnique({ where: { slug: "mira" } });
  if (!mira) throw new Error("character not found: run the seed first");
  const opening = getStory("mira")?.opening;

  let failures = 0;
  const check = (label: string, ok: boolean, detail = "") => {
    if (!ok) failures++;
    console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` (${detail})` : ""}`);
  };

  try {
    for (const id of [A, B]) await prisma.user.create({ data: { id, name: id } });

    const first = (await resolveConversation({ userId: A, characterId: mira.id })) ?? "";
    const again = await resolveConversation({ userId: A, characterId: mira.id });
    check("a second visit continues the same conversation", first !== "" && first === again);

    const fresh = await loadThread(A, mira.id);
    check(
      "a new conversation starts with the character's opening",
      fresh.messages.length === 1 &&
        fresh.messages[0].role === "assistant" &&
        fresh.messages[0].text === opening,
    );

    await prisma.message.create({
      data: { conversationId: first, role: "USER", content: "Hello" },
    });
    await prisma.message.create({
      data: { conversationId: first, role: "ASSISTANT", content: "Hi." },
    });
    await prisma.message.create({
      data: { conversationId: first, role: "ASSISTANT", content: "" },
    }); // a reply still being written
    const thread = await loadThread(A, mira.id);
    const roles = thread.messages.map((m) => m.role).join();
    check(
      "messages come back oldest first, without an unfinished reply",
      roles === "assistant,user,assistant" && thread.messages[2]?.text === "Hi.",
      roles,
    );
    check("the thread knows its conversation", thread.conversationId === first);

    const others = await loadThread(B, mira.id);
    check(
      "another person sees none of it",
      others.conversationId === null && others.messages.length === 0,
    );
    check(
      "another person cannot use this conversation",
      (await resolveConversation({ userId: B, characterId: mira.id, requestedId: first })) === null,
    );
    const openings = await prisma.message.count({
      where: { conversationId: first, content: opening },
    });
    check("the opening is saved once", openings === 1, String(openings));
  } finally {
    await deleteAccount(prisma, A).catch(() => undefined);
    await deleteAccount(prisma, B).catch(() => undefined);
    await prisma.$disconnect();
  }
  return failures;
}

main()
  .then((failures) => {
    console.log(
      failures
        ? `\n${failures} failures`
        : "\nThe thread continues, starts with the opening, and stays private.",
    );
    process.exit(failures ? 1 : 0);
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
