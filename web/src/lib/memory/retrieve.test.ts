import { describe, it, expect } from "vitest";
import { pickMemories, touchesHealth, type RetrievedMemory } from "./retrieve";

const options = { limit: 4, minScore: 0.5, maxAlways: 2 };
const mem = (content: string, score: number, importance = 3): RetrievedMemory => ({
  id: content,
  type: "fact",
  content,
  importance,
  createdAt: new Date(0),
  score,
});
const texts = (list: RetrievedMemory[]) => list.map((m) => m.content);

describe("pickMemories", () => {
  it("keeps the memories above the cut-off, best first", () => {
    const picked = pickMemories(
      [mem("The player likes tea.", 0.6), mem("The player likes rain.", 0.8)],
      options,
    );
    expect(texts(picked)).toEqual(["The player likes rain.", "The player likes tea."]);
  });

  it("drops memories below the cut-off", () => {
    expect(pickMemories([mem("The player likes tea.", 0.3)], options)).toEqual([]);
  });

  it("always includes a health fact, even with a low score, and puts it first", () => {
    const picked = pickMemories(
      [mem("The player likes tea.", 0.6), mem("The player is allergic to cats.", 0.1, 5)],
      options,
    );
    expect(texts(picked)).toEqual(["The player is allergic to cats.", "The player likes tea."]);
  });

  it("always includes the player's name", () => {
    expect(texts(pickMemories([mem("The player's name is Toni.", 0.05, 4)], options))).toEqual([
      "The player's name is Toni.",
    ]);
  });

  it("skips a near-duplicate and keeps the one that scored higher", () => {
    const picked = pickMemories(
      [
        mem("Toni has a brother named Daniel", 0.7),
        mem("The player's brother's name is Daniel.", 0.65),
      ],
      options,
    );
    expect(texts(picked)).toEqual(["Toni has a brother named Daniel"]);
  });

  it("never returns more than the limit", () => {
    const many = ["tea", "rain", "noodles", "chess", "dogs", "boats"].map((w, i) =>
      mem(`The player enjoys ${w} very much.`, 0.9 - i * 0.01),
    );
    expect(pickMemories(many, options)).toHaveLength(4);
  });

  it("returns nothing when nothing qualifies", () => {
    expect(pickMemories([], options)).toEqual([]);
  });
});

describe("touchesHealth", () => {
  it("is true for questions about food, places and animals", () => {
    expect(touchesHealth("Can you recommend a café? I can't be around cats.")).toBe(true);
    expect(touchesHealth("What should I eat tonight?")).toBe(true);
  });
  it("is false for an ordinary question", () => {
    expect(touchesHealth("Do you remember my name?")).toBe(false);
    expect(touchesHealth("Who leads the Council?")).toBe(false);
  });
});

describe("pickMemories without health", () => {
  it("leaves out a health fact that scores low when the topic is not health", () => {
    const list = [
      mem("The player is allergic to cats.", 0.1, 5),
      mem("The player likes tea.", 0.6),
    ];
    expect(texts(pickMemories(list, options, false))).toEqual(["The player likes tea."]);
  });
  it("still uses a health fact that scores high", () => {
    expect(
      texts(pickMemories([mem("The player is allergic to cats.", 0.7, 5)], options, false)),
    ).toEqual(["The player is allergic to cats."]);
  });
});
