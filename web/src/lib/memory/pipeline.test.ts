import { describe, it, expect } from "vitest";
import type { Gateway } from "../gateway/gateway";
import type { TranscriptLine } from "./extract-prompt";
import { dedupeBatch, refineMemories } from "./pipeline";
import { MemoryType } from "./schema";

function fakeGateway(supported: boolean) {
  const state = { calls: 0 };
  const gateway = {
    extractJSON: async () => {
      state.calls++;
      return { supported };
    },
  } as unknown as Gateway;
  return { gateway, state };
}

const transcript: TranscriptLine[] = [
  { speaker: "player", text: "Hi I am Toni" },
  { speaker: "character", text: "Welcome." },
  { speaker: "player", text: "I have a cat allergy and I arrived this morning" },
];

const memory = (content: string, importance = 2, type: MemoryType = "fact") => ({
  type,
  content,
  importance,
});

const run = (gateway: Gateway, memories: ReturnType<typeof memory>[], extra = {}) =>
  refineMemories({ gateway, memories, transcript, characterName: "Mira", ...extra });

describe("refineMemories", () => {
  it("keeps a supported memory, sets its importance by rules and records its source", async () => {
    const { gateway } = fakeGateway(true);
    const { kept, dropped } = await run(gateway, [memory("The player has a cat allergy.")]);
    expect(dropped).toEqual([]);
    expect(kept[0]).toMatchObject({
      importance: 5,
      source: "I have a cat allergy and I arrived this morning",
    });
  });

  it("drops an invented number without asking the model", async () => {
    const { gateway, state } = fakeGateway(true);
    const { kept, dropped } = await run(gateway, [memory("Toni is 26 years old.")]);
    expect(kept).toEqual([]);
    expect(dropped[0]).toContain("26");
    expect(state.calls).toBe(0);
  });

  it("drops a guess without asking the model", async () => {
    const { gateway, state } = fakeGateway(true);
    const { dropped } = await run(gateway, [memory("The player seems frustrated.")]);
    expect(dropped[0]).toContain("a guess");
    expect(state.calls).toBe(0);
  });

  it("drops a memory that no player message mentions", async () => {
    const { gateway, state } = fakeGateway(true);
    const { dropped } = await run(gateway, [memory("The player owns a boat.")]);
    expect(dropped[0]).toContain("no message from the player");
    expect(state.calls).toBe(0);
  });

  it("drops a memory the verifier does not support", async () => {
    const { gateway } = fakeGateway(false);
    const { kept, dropped } = await run(gateway, [memory("The player has a cat allergy.")]);
    expect(kept).toEqual([]);
    expect(dropped[0]).toContain("not supported");
  });

  it("drops a minor memory such as a temporary state", async () => {
    const { gateway } = fakeGateway(true);
    const { kept, dropped } = await run(gateway, [memory("The player arrived this morning.", 5)]);
    expect(kept).toEqual([]);
    expect(dropped[0]).toContain("too minor");
  });

  it("keeps one copy of a repeated memory", async () => {
    const { gateway } = fakeGateway(true);
    const { kept } = await run(gateway, [
      memory("The player has a cat allergy."),
      memory("The player has a cat allergy."),
    ]);
    expect(kept).toHaveLength(1);
  });

  it("skips the verifier when asked to", async () => {
    const { gateway, state } = fakeGateway(false);
    const { kept } = await run(gateway, [memory("The player has a cat allergy.")], {
      verify: false,
    });
    expect(kept).toHaveLength(1);
    expect(state.calls).toBe(0);
  });

  it("retypes a promise with no commitment as a preference", async () => {
    const { gateway } = fakeGateway(true);
    const { kept } = await run(
      gateway,
      [memory("The player is looking for areas that are not pet-friendly.", 4, "promise")],
      {
        transcript: [
          { speaker: "player", text: "I am looking for areas that are not pet friendly" },
        ],
      },
    );
    expect(kept[0]).toMatchObject({ type: "preference", importance: 3 });
  });
});

describe("dedupeBatch", () => {
  it("ignores case and punctuation", () => {
    expect(
      dedupeBatch([{ content: "The player is Toni." }, { content: "the player is toni" }]),
    ).toHaveLength(1);
  });
});
