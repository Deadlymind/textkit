/** Line ends. The tools only know the plain kind, and a text from Windows gets its own back afterwards. */
export type Ends = "\n" | "\r\n";

/** The kind of line break a text has most of, so that a single stray one does not turn all the others. */
export function endsOf(text: string): Ends {
  let pairs = 0;
  let single = 0;
  for (let at = text.indexOf("\n"); at >= 0; at = text.indexOf("\n", at + 1)) {
    if (text.charCodeAt(at - 1) === 13) pairs += 1;
    else single += 1;
  }
  return pairs > single ? "\r\n" : "\n";
}

export const evenEnds = (text: string): string => (text.includes("\r") ? text.replace(/\r\n?/g, "\n") : text);

export const withEnds = (text: string, ends: Ends): string => (ends === "\n" ? text : text.replace(/\r?\n/g, ends));
