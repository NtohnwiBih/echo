import "dotenv/config";
import { gatewayConfig } from "../src/lib/gateway/config";
import { createGateway } from "../src/lib/gateway/gateway";
import { createOllamaProvider } from "../src/lib/gateway/ollama";
import { searchMemories } from "../src/lib/memory/retrieve";
import { saveMemories } from "../src/lib/memory/store";
import { prisma } from "../src/lib/prisma";

/** Checks that one player's memories never reach another player, or another character. */
const USERS = ["isolation-test-a", "isolation-test-b"];

async function main(): Promise<number> {
  const gateway = createGateway({
    provider: createOllamaProvider(),
    log: () => {},
    config: gatewayConfig,
  });
  const mira = await prisma.character.findUnique({ where: { slug: "mira" } });
  const kael = await prisma.character.findUnique({ where: { slug: "kael" } });
  if (!mira || !kael) throw new Error("characters not found: run the seed first");

  let failures = 0;
  try {
    for (const id of USERS) await prisma.user.upsert({ where: { id }, update: {}, create: { id } });

    const put = (userId: string, characterId: string, word: string) =>
      saveMemories({
        prisma,
        gateway,
        userId,
        characterId,
        memories: [
          {
            type: "fact",
            content: `The player's secret codeword is pineapple ${word}.`,
            importance: 3,
          },
        ],
        promptVersion: 0,
        embedModel: gatewayConfig.models.embed,
      });
    await put(USERS[0], mira.id, "alpha");
    await put(USERS[1], mira.id, "beta");
    await put(USERS[0], kael.id, "gamma");

    const cases = [
      { label: "user A with Mira", userId: USERS[0], characterId: mira.id, expect: ["alpha"] },
      { label: "user B with Mira", userId: USERS[1], characterId: mira.id, expect: ["beta"] },
      { label: "user A with Kael", userId: USERS[0], characterId: kael.id, expect: ["gamma"] },
      { label: "user B with Kael", userId: USERS[1], characterId: kael.id, expect: [] as string[] },
    ];

    for (const c of cases) {
      const found = await searchMemories({
        prisma,
        gateway,
        userId: c.userId,
        characterId: c.characterId,
        question: "What is my secret codeword?",
      });
      const words = found
        .map((m) => m.content.match(/pineapple (\w+)/)?.[1])
        .filter((w): w is string => Boolean(w));
      const ok = words.length === c.expect.length && c.expect.every((w) => words.includes(w));
      if (!ok) failures++;
      console.log(
        `${ok ? "PASS" : "FAIL"}  ${c.label}: saw [${words.join(", ")}], expected [${c.expect.join(", ")}]`,
      );
    }
  } finally {
    // Deleting the users deletes their memories too.
    await prisma.user.deleteMany({ where: { id: { in: USERS } } });
    await prisma.$disconnect();
  }
  return failures;
}

main()
  .then((failures) => {
    console.log(
      failures ? `\n${failures} isolation failures` : "\nNo memory crossed a user or a character.",
    );
    process.exit(failures ? 1 : 0);
  })
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
