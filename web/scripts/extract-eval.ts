import { loadAllowed } from "../src/lib/content/allowed";
import "dotenv/config";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { z } from "zod";
import { gatewayConfig } from "../src/lib/gateway/config";
import { ExtractError, createGateway } from "../src/lib/gateway/gateway";
import { createOllamaProvider } from "../src/lib/gateway/ollama";
import {
  buildExtractionMessages,
  DEFAULT_EXTRACTION_PROMPT,
} from "../src/lib/memory/extract-prompt";
import { MEMORY_TYPES, extractedMemorySchema } from "../src/lib/memory/schema";
import { scoreExtraction } from "../src/lib/memory/score";
import { promptHash } from "../src/lib/prompt-hash";
import { refineMemories } from "@/lib/memory/pipeline";

/**
 * Runs the extraction on conversations with planted facts and traps, and scores
 * recall (planted facts found), wrong memories (traps fallen into) and extras.
 *
 * Usage: npx tsx scripts/extract-eval.ts [seeds] [prompt file] [model]
 * Example: npx tsx scripts/extract-eval.ts 1,2 data/prompts/extract-v3.txt
 */

const scenarioSchema = z.array(
  z.object({
    id: z.string(),
    transcript: z.array(z.object({ speaker: z.enum(["player", "character"]), text: z.string() })),
    expect: z.array(
      z.object({
        label: z.string(),
        type: z.enum(MEMORY_TYPES).optional(),
        all: z.array(z.string()),
        any: z.array(z.string()).optional(),
        minImportance: z.number().optional(),
      }),
    ),
    forbid: z
      .array(
        z.object({
          label: z.string(),
          all: z.array(z.string()),
          none: z.array(z.string()).optional(),
        }),
      )
      .default([]),
    maxMemories: z.number().optional(),
  }),
);

async function main() {
  const allowed = await loadAllowed(resolve("content"));
  const verify = process.argv.includes("--verify");
  const [seedsArg, promptFile, modelArg] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const seeds = (seedsArg ?? "1").split(",").map(Number);
  if (seeds.some(Number.isNaN)) throw new Error("seeds must be numbers, for example 1,2");
  const model = modelArg ?? gatewayConfig.models.extract;

  const scenarios = scenarioSchema.parse(
    JSON.parse(await readFile(resolve("data/extraction/scenarios.json"), "utf8")),
  );
  const template = promptFile
    ? (await readFile(resolve(promptFile), "utf8")).trim()
    : DEFAULT_EXTRACTION_PROMPT;

  const gateway = createGateway({
    provider: createOllamaProvider(),
    log: () => {},
    config: gatewayConfig,
  });

  console.log(
    `Extraction eval: ${scenarios.length} conversations, prompt ${promptHash(template)}${promptFile ? ` from ${promptFile}` : " (default)"}, model ${model}, seeds ${seeds.join(",")}\n`,
  );

  // Warm-up: loads the model so timings are fair.
  await gateway
    .extractJSON({
      schema: extractedMemorySchema,
      model,
      retries: 0,
      messages: buildExtractionMessages({
        characterName: "Mira",
        transcript: [{ speaker: "player", text: "Hello." }],
        template,
      }),
    })
    .catch(() => undefined);

  const totalExpected = scenarios.reduce((sum, s) => sum + s.expect.length, 0);
  const rows: string[] = [];

  for (const seed of seeds) {
    const show = seed === seeds[0];
    let found = 0;
    let wrong = 0;
    let extra = 0;
    let tooMany = 0;
    let invalid = 0;
    let dropped = 0;
    const started = performance.now();

    for (const scenario of scenarios) {
      try {
        const { memories } = await gateway.extractJSON({
          schema: extractedMemorySchema,
          model,
          temperature: 0,
          seed,
          messages: buildExtractionMessages({
            characterName: "Mira",
            transcript: scenario.transcript,
            template,
          }),
        });
        const { kept: grounded, dropped: reasons } = await refineMemories({
          gateway,
          memories,
          transcript: scenario.transcript,
          characterName: "Mira",
          allowedNames: allowed.names,
          verify,
        });
        dropped += reasons.length;
        const score = scoreExtraction(
          grounded,
          scenario.expect,
          scenario.forbid,
          scenario.maxMemories,
        );
        found += score.found.filter((f) => f.ok).length;
        wrong += score.wrong.length;
        extra += score.unmatched;
        if (score.tooMany) tooMany++;

        if (show) {
          console.log(`== ${scenario.id}`);
          for (const m of memories) console.log(`   [${m.type}, ${m.importance}] ${m.content}`);
          for (const reason of reasons) console.log(`   DROPPED ${reason}`);
          for (const f of score.found) console.log(`   ${f.ok ? "found  " : "MISSING"} ${f.label}`);
          for (const w of score.wrong) console.log(`   WRONG   ${w}`);
          if (score.tooMany) console.log("   TOO MANY memories for small talk");
          console.log();
        }
      } catch (e) {
        if (!(e instanceof ExtractError)) throw e;
        invalid++;
        if (show)
          console.log(`== ${scenario.id}\n   INVALID after ${e.attempts} attempts: ${e.message}\n`);
      }
    }

    const secs = ((performance.now() - started) / 1000).toFixed(0);
    rows.push(
      `${String(seed).padEnd(6)}${`${found}/${totalExpected}`.padEnd(9)}${String(wrong).padEnd(7)}${String(extra).padEnd(7)}${String(dropped).padEnd(8)}${String(tooMany).padEnd(9)}${String(invalid).padEnd(9)}${secs}`,
    );
  }

  console.log("seed  recall   wrong extra dropped tooMany invalid secs");
  for (const row of rows) console.log(row);
  console.log(
    "\nwrong = traps fallen into. extra = grounded memories that match no expectation. dropped = ungrounded memories rejected before scoring. A difference smaller than the gap between seeds is noise.",
  );
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
