import { describe, it, expect } from "vitest";
import { createSentenceLimiter, limitSentences } from "./sentences";

describe("limitSentences", () => {
  it("keeps a reply that is shorter than the limit", () => {
    expect(limitSentences("One. Two.")).toBe("One. Two.");
  });

  it("cuts after the third sentence", () => {
    expect(limitSentences("One. Two. Three. Four.")).toBe("One. Two. Three.");
  });

  it("counts questions and exclamations", () => {
    expect(limitSentences("Really? Yes! Sure. More.")).toBe("Really? Yes! Sure.");
  });

  it("does not count an ellipsis as the end of a sentence", () => {
    expect(limitSentences("Well... I think so. Yes. Fine. Extra.")).toBe(
      "Well... I think so. Yes. Fine.",
    );
  });

  it("does not count a decimal point", () => {
    expect(limitSentences("It costs 4.2 credits. Yes. Fine. Extra.")).toBe(
      "It costs 4.2 credits. Yes. Fine.",
    );
  });

  it("ignores full stops inside an action", () => {
    expect(limitSentences("*nods slowly. then speaks.* Hello. Yes. Fine. Extra.")).toBe(
      "*nods slowly. then speaks.* Hello. Yes. Fine.",
    );
  });

  it("works with a limit of one", () => {
    expect(limitSentences("One. Two.", 1)).toBe("One.");
  });
});

describe("createSentenceLimiter", () => {
  it("says when to stop, and keeps saying it", () => {
    const limiter = createSentenceLimiter(1);
    expect(limiter.push("One. Two.")).toEqual({ text: "One.", done: true });
    expect(limiter.push("More")).toEqual({ text: "", done: true });
  });

  it("gives the same result when the text arrives one character at a time", () => {
    const text = "Well... I think so. *nods.* Yes! Fine. Extra.";
    const limiter = createSentenceLimiter(3);
    let streamed = "";
    for (const char of text) streamed += limiter.push(char).text;
    expect(streamed).toBe(limitSentences(text, 3));
  });
});
