import { describe, it, expect } from "vitest";
import { memoryTier, timeAgo, toSecondPerson } from "./present";

describe("toSecondPerson", () => {
  it("turns the player into you, with the verb to match", () => {
    expect(toSecondPerson("The player has a cat allergy.")).toBe("You have a cat allergy.");
    expect(toSecondPerson("The player is looking for areas that are not pet-friendly.")).toBe(
      "You are looking for areas that are not pet-friendly.",
    );
    expect(toSecondPerson("The player prefers working alone.")).toBe("You prefer working alone.");
  });
  it("handles a possessive, straight or curly", () => {
    expect(toSecondPerson("The player's name is Toni.")).toBe("Your name is Toni.");
    expect(toSecondPerson("The player\u2019s brother spent the last summer in Aetheria.")).toBe(
      "Your brother spent the last summer in Aetheria.",
    );
  });
  it("leaves verbs that need no change", () => {
    expect(toSecondPerson("The player used to work in the city's infrastructure department.")).toBe(
      "You used to work in the city's infrastructure department.",
    );
    expect(toSecondPerson("The player will bring Mira the footage tomorrow.")).toBe(
      "You will bring Mira the footage tomorrow.",
    );
  });
  it("skips a leading adverb", () => {
    expect(toSecondPerson("The player always takes tea.")).toBe("You always take tea.");
  });
  it("changes their to your", () => {
    expect(toSecondPerson("The player prefers to discover a city on their own.")).toBe(
      "You prefer to discover a city on your own.",
    );
  });
  it("spells verbs ending in s, sses, ches and ies correctly", () => {
    expect(toSecondPerson("The player misses home.")).toBe("You miss home.");
    expect(toSecondPerson("The player watches the market.")).toBe("You watch the market.");
    expect(toSecondPerson("The player likes rain.")).toBe("You like rain.");
    expect(toSecondPerson("The player uses a cane.")).toBe("You use a cane.");
    expect(toSecondPerson("The player studies at night.")).toBe("You study at night.");
  });
  it("leaves any other memory exactly as it is", () => {
    expect(toSecondPerson("Toni has a brother named Daniel")).toBe(
      "Toni has a brother named Daniel",
    );
    expect(toSecondPerson("Daniel is a nurse")).toBe("Daniel is a nurse");
  });
});

describe("timeAgo", () => {
  const now = new Date(2026, 11, 9, 12, 0, 0);
  const before = (ms: number) => new Date(now.getTime() - ms);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;

  it("says just now for the first minute and for the future", () => {
    expect(timeAgo(before(30_000), now)).toBe("just now");
    expect(timeAgo(before(-5 * minute), now)).toBe("just now");
  });
  it("counts minutes and hours", () => {
    expect(timeAgo(before(minute), now)).toBe("1 minute ago");
    expect(timeAgo(before(5 * minute), now)).toBe("5 minutes ago");
    expect(timeAgo(before(3 * hour), now)).toBe("3 hours ago");
  });
  it("says yesterday, then days, weeks and months", () => {
    expect(timeAgo(before(day), now)).toBe("yesterday");
    expect(timeAgo(before(5 * day), now)).toBe("5 days ago");
    expect(timeAgo(before(20 * day), now)).toBe("2 weeks ago");
    expect(timeAgo(before(90 * day), now)).toBe("3 months ago");
  });
});

describe("memoryTier", () => {
  it("makes importance 4 and 5 core and the rest detail", () => {
    expect(memoryTier(5)).toBe("core");
    expect(memoryTier(4)).toBe("core");
    expect(memoryTier(3)).toBe("detail");
  });
});
