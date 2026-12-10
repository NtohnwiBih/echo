import { describe, it, expect } from "vitest";
import { planTidy, type TidyInput } from "./tidy";

let counter = 0;
const row = (content: string, over: Partial<TidyInput> = {}): TidyInput => ({
  id: `m${++counter}`,
  type: "fact",
  content,
  importance: 3,
  createdAt: new Date(2026, 10, 1, 12, counter),
  edited: false,
  ...over,
});

describe("planTidy", () => {
  it("removes temporary states that were saved before the rule existed", () => {
    const plan = planTidy([
      row("The player is a newcomer to the city."),
      row("The player is visiting Aetheria."),
    ]);
    expect(plan.remove).toHaveLength(2);
    expect(plan.remove[0].reason).toContain("too minor");
  });

  it("retypes a promise with no commitment", () => {
    const plan = planTidy([
      row("The player is looking for areas that are not pet-friendly.", {
        type: "promise",
        importance: 4,
      }),
    ]);
    expect(plan.remove).toEqual([]);
    expect(plan.update[0]).toMatchObject({ type: "preference", importance: 3 });
  });

  it("keeps the earlier of two near-duplicates", () => {
    const a = row("Toni has a brother named Daniel", { importance: 4 });
    const b = row("The player's brother's name is Daniel.", { importance: 4 });
    const plan = planTidy([a, b]);
    expect(plan.remove.map((r) => r.id)).toEqual([b.id]);
  });

  it("never touches a memory the player edited", () => {
    const plan = planTidy([row("The player is a newcomer to the city.", { edited: true })]);
    expect(plan).toEqual({ remove: [], update: [] });
  });

  it("lets an edited memory win against an automatic duplicate", () => {
    const mine = row("The player's brother's name is Daniel.", { edited: true });
    const auto = row("Toni has a brother named Daniel", { importance: 4 });
    expect(planTidy([mine, auto]).remove.map((r) => r.id)).toEqual([auto.id]);
  });

  it("leaves a good memory alone", () => {
    expect(planTidy([row("The player has a cat allergy.", { importance: 5 })])).toEqual({
      remove: [],
      update: [],
    });
  });
});
