import { describe, it, expect } from "vitest";
import {
  calibrateImportance,
  isHealthMemory,
  isNameMemory,
  retypeMemory,
  worthKeeping,
} from "./importance";

const rate = (
  type: Parameters<typeof calibrateImportance>[0]["type"],
  content: string,
  importance = 5,
) => calibrateImportance({ type, content, importance });

describe("calibrateImportance", () => {
  it("puts health first, whatever the type or the model said", () => {
    expect(rate("fact", "The player is allergic to cats.", 1)).toBe(5);
    expect(rate("preference", "The player avoids sugar because of diabetes.", 2)).toBe(5);
  });

  it("rates names and family at 4", () => {
    expect(rate("fact", "The player's name is Toni.")).toBe(4);
    expect(rate("fact", "The player has a brother named Daniel.")).toBe(4);
  });

  it("rates promises at 4 and events and preferences at 3", () => {
    expect(rate("promise", "The player promised to visit Lena on Friday.")).toBe(4);
    expect(rate("event", "The player's brother spent last summer in Aetheria.")).toBe(3);
    expect(rate("preference", "The player prefers working alone.")).toBe(3);
  });

  it("rates a job or an age at 3", () => {
    expect(rate("fact", "The player is a lifestyle and travel content creator.")).toBe(3);
    expect(rate("fact", "Toni is 26 years old.")).toBe(3);
  });

  it("rates a plain mood low and a fear high", () => {
    expect(rate("emotion", "The player feels defensive.")).toBe(2);
    expect(rate("emotion", "The blackouts scare the player.")).toBe(4);
  });

  it("caps temporary states at 2", () => {
    expect(rate("fact", "The player is new to Aetheria.")).toBe(2);
    expect(rate("fact", "The player is planning to meet Mira later.")).toBe(2);
  });

  it("never lets an unclassified fact reach 4 or 5", () => {
    expect(rate("fact", "The player likes the Glassline cafés.", 5)).toBe(3);
  });

  it("rates a promise-typed memory with no commitment as a preference", () => {
    expect(rate("promise", "The player is looking for areas that are not pet-friendly.")).toBe(3);
  });

  it("keeps a real commitment at 4 even when it mentions tomorrow", () => {
    expect(rate("promise", "The player will bring Mira the camera footage tomorrow.")).toBe(4);
  });

  it("caps this morning and today at 2", () => {
    expect(rate("event", "The player saw an article today in district nine.")).toBe(2);
    expect(rate("fact", "The player arrived this morning.")).toBe(2);
  });

  it("treats being a newcomer, a visitor or a browser as temporary", () => {
    expect(rate("fact", "The player is a newcomer to the city.")).toBe(2);
    expect(rate("fact", "The player is visiting Aetheria.")).toBe(2);
    expect(
      rate("fact", "The player is interested in finding places to spend their time in the city."),
    ).toBe(2);
  });
});

describe("worthKeeping", () => {
  it("keeps 3 and above", () => {
    expect(worthKeeping(3)).toBe(true);
    expect(worthKeeping(2)).toBe(false);
  });
});

describe("isHealthMemory and isNameMemory", () => {
  it("recognises a health fact", () => {
    expect(isHealthMemory("The player is allergic to cats.")).toBe(true);
    expect(isHealthMemory("The player likes tea.")).toBe(false);
  });
  it("recognises the player's own name, and not a relative's", () => {
    expect(isNameMemory("The player's name is Toni.")).toBe(true);
    expect(isNameMemory("The player is called Toni.")).toBe(true);
    expect(isNameMemory("The player's brother's name is Daniel.")).toBe(false);
    expect(isNameMemory("Toni has a brother named Daniel")).toBe(false);
  });
});

describe("retypeMemory", () => {
  it("keeps a real promise as a promise", () => {
    expect(
      retypeMemory({ type: "promise", content: "The player will bring the footage tomorrow." }),
    ).toBe("promise");
  });
  it("turns a promise with no commitment into a preference", () => {
    expect(
      retypeMemory({
        type: "promise",
        content: "The player is looking for areas that are not pet-friendly.",
      }),
    ).toBe("preference");
  });
  it("leaves other types alone", () => {
    expect(retypeMemory({ type: "fact", content: "The player has a cat." })).toBe("fact");
  });
});

describe("commitments", () => {
  it("does not treat a casual plan as a promise", () => {
    expect(
      retypeMemory({ type: "promise", content: "The player will try the noodle stall later." }),
    ).toBe("preference");
  });
  it("treats a plan with a date as a promise", () => {
    expect(
      retypeMemory({ type: "promise", content: "The player will visit Lena on Friday." }),
    ).toBe("promise");
  });
  it("keeps an intolerance", () => {
    expect(rate("fact", "The player is lactose intolerant.")).toBe(5);
  });
});

describe("lasting things only", () => {
  it("drops how a conversation began, hopes, and empty statements", () => {
    expect(
      rate("fact", "The player found themselves in Aetheria by placing their finger on a map."),
    ).toBe(2);
    expect(
      rate("fact", "The player hopes to have a good time in Aetheria despite the tension."),
    ).toBe(2);
    expect(rate("fact", "The player is interested in Aetheria.")).toBe(2);
    expect(rate("fact", "The player is looking for a new start.")).toBe(2);
    expect(rate("preference", "The player prefers a city that fits their needs.")).toBe(2);
  });

  it("keeps what a friend would remember", () => {
    for (const text of [
      "The player has two dogs, Biscuit and Rex.",
      "The player is a violinist.",
      "The player lives in Yaoundé.",
      "The player grew up in Yaoundé.",
      "The player is considering relocating.",
      "The player prefers working alone on cases.",
    ]) {
      expect(rate("fact", text)).toBeGreaterThanOrEqual(3);
    }
  });

  it("keeps a feeling about a person, and drops a plain mood", () => {
    expect(rate("emotion", "The player is nervous about their daughter starting school.")).toBe(3);
    expect(rate("emotion", "The player is hopeful about having a good time in Aetheria.")).toBe(2);
  });
});

describe("health facts", () => {
  it("are always facts, whatever the model called them", () => {
    expect(retypeMemory({ type: "preference", content: "The player is allergic to cats." })).toBe(
      "fact",
    );
    expect(retypeMemory({ type: "emotion", content: "The player has a phobia of heights." })).toBe(
      "fact",
    );
  });
  it("leave other memories alone", () => {
    expect(retypeMemory({ type: "preference", content: "The player likes tea." })).toBe(
      "preference",
    );
  });
});

describe("health words", () => {
  it("recognises intolerances, anaphylaxis and phobias", () => {
    for (const text of [
      "The player is lactose intolerant.",
      "The player has anaphylaxis.",
      "The player has arachnophobia.",
    ]) {
      expect(isHealthMemory(text)).toBe(true);
    }
  });
  it("does not treat ordinary memories as health", () => {
    expect(isHealthMemory("The player likes tea.")).toBe(false);
  });
});
