import {
  allowedNamesFromFacts,
  inventedNames,
  inventedNumberWords,
  inventedNumbers,
} from "../invention";

export type ReplyFlags = { names: string[]; numbers: string[]; numberWords: string[] };

type Allowed = { names: Set<string>; numberWords: Set<string> };

/** What the player has said in the conversation: the character may repeat it. */
function fromPlayer(playerMessages: string[]) {
  const text = playerMessages.join(" ");
  return {
    names: allowedNamesFromFacts(playerMessages),
    numbers: new Set(inventedNumbers(text)),
    numberWords: new Set(inventedNumberWords(text, new Set()).map((w) => w.toLowerCase())),
  };
}

/** Names, digits and number words in a reply that neither the content nor the player supplied. */
export function checkReply(
  reply: string,
  allowed: Allowed,
  playerMessages: string[] = [],
): ReplyFlags {
  const player = fromPlayer(playerMessages);
  const names = new Set([...allowed.names, ...player.names]);
  const numberWords = new Set([...allowed.numberWords, ...player.numberWords]);
  return {
    names: [...new Set(inventedNames(reply, names))],
    numbers: inventedNumbers(reply).filter((n) => !player.numbers.has(n)),
    numberWords: inventedNumberWords(reply, numberWords),
  };
}

export function hasFlags(flags: ReplyFlags): boolean {
  return flags.names.length + flags.numbers.length + flags.numberWords.length > 0;
}
