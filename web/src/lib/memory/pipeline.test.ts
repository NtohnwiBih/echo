import { describe, it, expect } from "vitest";
import type { Gateway } from "../gateway/gateway";
import type { TranscriptLine } from "./extract-prompt";
import { dedupeBatch, refineMemories, repeatsAlias } from "./pipeline";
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

  it("keeps only the most important memories when there is a cap", async () => {
    const { gateway } = fakeGateway(true);
    const { kept, dropped } = await run(
      gateway,
      [
        memory("The player likes cats.", 3),
        memory("The player has a cat allergy."),
        memory("The player saw a cat.", 3),
        memory("The player's name is Toni.", 4),
      ],
      { maxKept: 2 },
    );
    expect(kept.map((m) => m.content)).toEqual([
      "The player has a cat allergy.",
      "The player's name is Toni.",
    ]);
    expect(dropped.filter((d) => d.includes("most important"))).toHaveLength(2);
  });

  it("does not spend the verifier on memories beyond the cap", async () => {
    const { gateway, state } = fakeGateway(true);
    await run(
      gateway,
      [
        memory("The player likes cats.", 3),
        memory("The player has a cat allergy."),
        memory("The player saw a cat.", 3),
      ],
      { maxKept: 1 },
    );
    expect(state.calls).toBe(1);
  });

  it("drops a name memory that only repeats the alias, without asking the model", async () => {
    const { gateway, state } = fakeGateway(true);
    const { kept, dropped } = await run(gateway, [memory("The player's name is Toni.", 4)], {
      knownAlias: "Toni",
    });
    expect(kept).toEqual([]);
    expect(dropped[0]).toContain("already known");
    expect(state.calls).toBe(0);
  });

  it("keeps a name the player gives that is not the alias", async () => {
    const { gateway } = fakeGateway(true);
    const { kept } = await run(gateway, [memory("The player's name is Toni.", 4)], {
      knownAlias: "Dime",
    });
    expect(kept).toHaveLength(1);
  });

  it("does not keep a casual plan as a promise", async () => {
    const { gateway } = fakeGateway(true);
    const { kept, dropped } = await run(
      gateway,
      [memory("The player will try the noodle stall later.", 4, "promise")],
      {
        transcript: [{ speaker: "player", text: "Nice, I'll try the noodle stall later." }],
      },
    );
    expect(kept).toEqual([]);
    expect(dropped[0]).toContain("too minor");
  });

  it("does not ask the model when the player plainly said it in one sentence", async () => {
    const { gateway, state } = fakeGateway(false);
    const { kept } = await run(
      gateway,
      [memory("The player has two dogs named Biscuit and Rex.", 3)],
      {
        transcript: [{ speaker: "player", text: "I have two dogs, Biscuit and Rex." }],
      },
    );
    expect(kept).toHaveLength(1);
    expect(state.calls).toBe(0);
  });

  it("still asks the model when the sentence is about someone else", async () => {
    const { gateway, state } = fakeGateway(false);
    const { kept } = await run(
      gateway,
      [memory("The player has two dogs named Biscuit and Rex.", 3)],
      {
        transcript: [{ speaker: "player", text: "My brother has two dogs, Biscuit and Rex." }],
      },
    );
    expect(kept).toEqual([]);
    expect(state.calls).toBe(1);
  });

  it("stores an allergy as a fact even when the model called it a preference", async () => {
    const { gateway } = fakeGateway(true);
    const { kept } = await run(
      gateway,
      [memory("The player is allergic to cats.", 3, "preference")],
      {
        transcript: [
          {
            speaker: "player",
            text: "I'm allergic to cats, so keep me away from the Whiskers cafe.",
          },
        ],
      },
    );
    expect(kept[0]).toMatchObject({ type: "fact", importance: 5 });
  });

  it("drops a feeling with no object", async () => {
    const { gateway, state } = fakeGateway(true);
    const { kept, dropped } = await run(gateway, [memory("The player is scared.", 5, "emotion")], {
      transcript: [{ speaker: "player", text: "The blackouts scare me." }],
    });
    expect(kept).toEqual([]);
    expect(dropped[0]).toContain("too vague");
    expect(state.calls).toBe(0);
  });

  it("keeps a feeling that says what it is about", async () => {
    const { gateway } = fakeGateway(true);
    const { kept } = await run(
      gateway,
      [memory("The player is afraid of heights.", 5, "emotion")],
      {
        transcript: [{ speaker: "player", text: "I am afraid of heights." }],
      },
    );
    expect(kept).toHaveLength(1);
  });
});

describe("dedupeBatch", () => {
  it("ignores case and punctuation", () => {
    expect(
      dedupeBatch([{ content: "The player is Toni." }, { content: "the player is toni" }]),
    ).toHaveLength(1);
  });
});

describe("repeatsAlias", () => {
  it("recognises the alias as the player's name", () => {
    expect(repeatsAlias("The player's name is Dime.", "Dime")).toBe(true);
    expect(repeatsAlias("The player is called dime.", "Dime")).toBe(true);
  });
  it("does not touch other memories, or a different name", () => {
    expect(repeatsAlias("The player has a brother named Dime.", "Dime")).toBe(false);
    expect(repeatsAlias("The player's name is Toni.", "Dime")).toBe(false);
  });
  it("does nothing without an alias", () => {
    expect(repeatsAlias("The player's name is Dime.")).toBe(false);
  });
});
