import { characters } from "../characters";
import { allowedNamesFromFacts, allowedNumberWordsFromFacts } from "../invention";
import { loadContent } from "./load";

export type Allowed = { names: Set<string>; numberWords: Set<string> };

/**
 * Names and number words that appear in the public content: a reply may use
 * them freely. Locked secrets are left out, so a name that only appears there
 * would be flagged if a character said it.
 */
export async function loadAllowed(contentDir: string): Promise<Allowed> {
  const { docs, issues } = await loadContent(contentDir);
  if (issues.some((issue) => issue.level === "error")) {
    throw new Error("content has errors: run npm run content:check");
  }
  const texts = docs
    .filter((doc) => doc.meta.visibility !== "locked")
    .flatMap((doc) => doc.facts.map((fact) => fact.text));
  return {
    names: allowedNamesFromFacts(
      texts,
      characters.map((c) => c.name),
    ),
    numberWords: allowedNumberWordsFromFacts(texts),
  };
}
