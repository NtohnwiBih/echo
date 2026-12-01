import "dotenv/config";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { z } from "zod";
import { cohensKappa, percentAgreement } from "../src/lib/evals/agreement";
import { gatewayConfig } from "../src/lib/gateway/config";
import { createGateway } from "../src/lib/gateway/gateway";
import { createOllamaProvider } from "../src/lib/gateway/ollama";
import { verifyMemory } from "../src/lib/memory/verify";

/** Checks the support check against labelled cases. Usage: npx tsx scripts/verify-eval.ts */

const casesSchema = z.array(
  z.object({
    id: z.string(),
    quote: z.string(),
    memory: z.string(),
    supported: z.boolean(),
    source: z.enum(["real", "synthetic"]),
  }),
);

async function main() {
  const cases = casesSchema.parse(
    JSON.parse(await readFile(resolve("data/verify/cases.json"), "utf8")),
  );
  const gateway = createGateway({
    provider: createOllamaProvider(),
    log: () => {},
    config: gatewayConfig,
  });

  const human: string[] = [];
  const judge: string[] = [];
  let falseAccepts = 0;
  let falseRejects = 0;
  let realFalseAccepts = 0;
  const started = performance.now();

  for (const c of cases) {
    const said = await verifyMemory({ gateway, quote: c.quote, memory: c.memory }).catch(
      () => false,
    );
    human.push(c.supported ? "supported" : "unsupported");
    judge.push(said ? "supported" : "unsupported");

    const agrees = said === c.supported;
    if (!agrees && said) {
      falseAccepts++;
      if (c.source === "real") realFalseAccepts++;
    }
    if (!agrees && !said) falseRejects++;
    console.log(
      `${agrees ? "ok      " : said ? "ACCEPTED" : "REJECTED"} ${c.id.padEnd(18)} human: ${c.supported ? "supported  " : "unsupported"} judge: ${said ? "supported" : "unsupported"}`,
    );
  }

  const seconds = ((performance.now() - started) / 1000).toFixed(0);
  console.log(
    `\nAgreement: ${(percentAgreement(human, judge) * 100).toFixed(0)}% (${judge.filter((j, i) => j === human[i]).length}/${cases.length}), kappa ${cohensKappa(human, judge).toFixed(2)}, ${seconds} s`,
  );
  console.log(
    `False accepts (a wrong memory would get through): ${falseAccepts}, of which on real cases: ${realFalseAccepts}`,
  );
  console.log(`False rejects (a good memory would be lost): ${falseRejects}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
