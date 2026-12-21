import { describe, it, expect } from "vitest";
import { lexicallySupported } from "./lexical";

const says = (memory: string, ...player: string[]) => lexicallySupported(memory, player);

describe("lexicallySupported: yes to the obvious", () => {
  it("accepts a plain first-person statement containing every word of the memory", () => {
    expect(
      says(
        "The player has two dogs named Biscuit and Rex.",
        "That sounds hard. For what it's worth, I have two dogs, Biscuit and Rex.",
      ),
    ).toBe(true);
  });
  it("accepts one sentence even when a nearby sentence says something similar", () => {
    expect(
      says("The player studied in Lagos.", "I grew up in Yaoundé. Lagos is where I studied."),
    ).toBe(true);
  });
  it("accepts a present-tense statement", () => {
    expect(says("The player lives in Yaoundé.", "I live in Yaoundé.")).toBe(true);
  });
  it("accepts 'used to' when both say it", () => {
    expect(
      says(
        "The player used to work in the city's infrastructure department.",
        "I used to work in the city's infrastructure department.",
      ),
    ).toBe(true);
  });
});

describe("lexicallySupported: no whenever the meaning could differ", () => {
  it("does not join words from two different sentences", () => {
    expect(
      says("The player grew up in Lagos.", "I grew up in Yaoundé. Lagos is where I studied."),
    ).toBe(false);
  });
  it("refuses a negation", () => {
    expect(
      says("The player has a brother named Daniel.", "I don't have a brother named Daniel."),
    ).toBe(false);
  });
  it("refuses a statement about someone else", () => {
    expect(says("The player has two dogs.", "My brother has two dogs.")).toBe(false);
    expect(says("The player has two dogs.", "Omar has two dogs and I like them.")).toBe(false);
  });
  it("refuses a question", () => {
    expect(says("The player has a cat.", "Do I have a cat?")).toBe(false);
  });
  it("refuses a wish, a maybe and a plan", () => {
    expect(says("The player has two dogs.", "I want to adopt two dogs.")).toBe(false);
    expect(says("The player has two dogs.", "Maybe I have two dogs.")).toBe(false);
    expect(says("The player moved to Lagos.", "I will move to Lagos next year.")).toBe(false);
  });
  it("refuses something that used to be true", () => {
    expect(says("The player has two dogs.", "I used to have two dogs.")).toBe(false);
  });
  it("refuses relayed speech", () => {
    expect(says("The player has two dogs.", "He said I have two dogs.")).toBe(false);
  });
  it("does not treat a different word form as the same word", () => {
    expect(says("The player is a student in Lagos.", "I studied in Lagos.")).toBe(false);
    expect(says("The player studied in Lagos.", "I study in Lagos.")).toBe(false);
  });
  it("needs more than one meaningful word", () => {
    expect(says("The player is happy.", "I am happy.")).toBe(false);
  });
  it("leaves a memory that is a small part of a long sentence to the model", () => {
    expect(
      says(
        "The player has two dogs.",
        "I have two dogs, a cat, three birds, and a house by the sea.",
      ),
    ).toBe(false);
  });
});
