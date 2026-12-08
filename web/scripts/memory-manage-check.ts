import "dotenv/config";
import { gatewayConfig } from "../src/lib/gateway/config";
import { createGateway } from "../src/lib/gateway/gateway";
import { createOllamaProvider } from "../src/lib/gateway/ollama";
import { deleteMemory, listMemories, updateMemory } from "../src/lib/memory/manage";
import { searchMemories } from "../src/lib/memory/retrieve";
import { saveMemories } from "../src/lib/memory/store";
import { prisma } from "../src/lib/prisma";

/** Checks view, edit and delete against real rows, including that other players cannot touch them. */
const [A, B] = ["manage-test-a", "manage-test-b"];

async function main(): Promise<number> {
  const gateway = createGateway({
    provider: createOllamaProvider(),
    log: () => {},
    config: gatewayConfig,
  });
  const mira = await prisma.character.findUnique({ where: { slug: "mira" } });
  if (!mira) throw new Error("character not found: run the seed first");

  let failures = 0;
  const check = (label: string, ok: boolean, detail = "") => {
    if (!ok) failures++;
    console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` (${detail})` : ""}`);
  };

  try {
    for (const id of [A, B])
      await prisma.user.upsert({ where: { id }, update: {}, create: { id } });
    await saveMemories({
      prisma,
      gateway,
      userId: A,
      characterId: mira.id,
      memories: [
        {
          type: "fact",
          content: "The player's secret codeword is pineapple alpha.",
          importance: 3,
        },
      ],
      promptVersion: 4,
      embedModel: gatewayConfig.models.embed,
    });

    const mine = await listMemories(prisma, A);
    const id = mine[0]?.id ?? "missing";
    check(
      "A sees exactly one memory, from Mira",
      mine.length === 1 && mine[0].characterSlug === "mira",
    );
    check("B sees none of A's memories", (await listMemories(prisma, B)).length === 0);

    const stolenEdit = await updateMemory({
      prisma,
      gateway,
      userId: B,
      id,
      content: "The player is a spy.",
    });
    check("B cannot edit A's memory", !stolenEdit.ok && stolenEdit.reason === "not-found");
    check(
      "A's text is unchanged after B tried",
      (await listMemories(prisma, A))[0].content.includes("pineapple alpha"),
    );
    check("B cannot delete A's memory", (await deleteMemory(prisma, B, id)) === false);
    check("A still has it", (await listMemories(prisma, A)).length === 1);

    const tooShort = await updateMemory({ prisma, gateway, userId: A, id, content: "hi" });
    check("an edit that is too short is refused", !tooShort.ok && tooShort.reason === "invalid");

    const edited = await updateMemory({
      prisma,
      gateway,
      userId: A,
      id,
      content: "  The player's  secret codeword is mango omega. ",
    });
    check("A can edit their own memory", edited.ok);
    const after = (await listMemories(prisma, A))[0];
    check(
      "the new text is tidied and marked as edited by the player",
      after.content === "The player's secret codeword is mango omega." && after.editedByPlayer,
    );

    const found = await searchMemories({
      prisma,
      gateway,
      userId: A,
      characterId: mira.id,
      question: "mango omega codeword",
    });
    check(
      "retrieval finds the new meaning (re-embedded)",
      found[0]?.content.includes("mango") === true,
      found[0] ? found[0].score.toFixed(2) : "no result",
    );

    check("A can delete their memory", (await deleteMemory(prisma, A, id)) === true);
    check("it is gone from A's list", (await listMemories(prisma, A)).length === 0);
    check("it is gone from the table", (await prisma.memory.count({ where: { id } })) === 0);
    check("deleting it again reports not found", (await deleteMemory(prisma, A, id)) === false);
  } finally {
    // Deleting the users deletes their memories too.
    await prisma.user.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }
  return failures;
}

main()
  .then((failures) => {
    console.log(
      failures
        ? `\n${failures} failures`
        : "\nView, edit and delete work, and nobody can touch another player's memories.",
    );
    process.exit(failures ? 1 : 0);
  })
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
