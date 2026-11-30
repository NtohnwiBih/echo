/**
 * Stops a streamed reply after `max` sentences. Small models ignore "two to
 * four sentences", so the backend enforces it. Call push() with each piece of
 * text. It returns the text to send and whether to stop reading.
 *
 * Not counted as the end of a sentence: an ellipsis ("Well... I think"), a
 * decimal point ("4.2"), and anything inside an *action*.
 */
export function createSentenceLimiter(max = 3) {
  let sentences = 0;
  let inAction = false;
  let run = ""; // the . ! ? characters seen just now
  let finished = false;

  function push(text: string): { text: string; done: boolean } {
    let out = "";
    for (const char of text) {
      if (finished) break;

      if (char === "*") {
        inAction = !inAction;
        run = "";
        out += char;
        continue;
      }

      if (!inAction && /[.!?]/.test(char)) {
        run += char;
        out += char;
        continue;
      }

      // Whitespace right after . ! or ? confirms the sentence ended.
      if (!inAction && run && /\s/.test(char)) {
        const ellipsis = /^\.{2,}$/.test(run);
        run = "";
        if (!ellipsis) {
          sentences++;
          if (sentences >= max) {
            finished = true;
            break; // cut right after the final full stop
          }
        }
        out += char;
        continue;
      }

      run = "";
      out += char;
    }
    return { text: out, done: finished };
  }

  return { push };
}

/** The same limit applied to a finished reply. */
export function limitSentences(text: string, max = 3): string {
  return createSentenceLimiter(max).push(text).text.trim();
}
