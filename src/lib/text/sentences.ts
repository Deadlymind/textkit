/** A stretch of a text: from the first character up to, but not including, the last. */
export interface Span {
  from: number;
  to: number;
}

/** Shortened words whose full stop does not end a sentence. */
const ABBREVIATIONS = new Set(
  (
    "mr mrs ms dr prof sr jr st vs e.g i.e fig gen col lt sgt rev approx est dept vol pp ca cf mt " +
    "bzw z.b d.h u.a nr evtl ggf inkl str sra dra ud uds pág p.ej p.ex sig dott pag bijv dhr mevr o.a d.w.z " +
    "np tzn ul m.in т.е г им ул стр örn bkz sn"
  ).split(" "),
);
/** These often do end one: they only count as shortened when the sentence visibly goes on in small letters. */
const TRAILING = new Set("etc inc ltd co usw ecc itd itp enz vb др т.д т.п".split(" "));

// Western marks need a gap after them (3.14, example.com). The marks of other scripts end a sentence by themselves.
// The look behind keeps a long run of dots from being tried again at every dot.
const TERMINATOR = /(?<![.!?…؟۔])[.!?…؟۔]+["'”’»)\]]*(?=\s|$)|[।॥։።។။]+["'”’»)\]]*|[。！？｡]+[」』”’）)\]]*|[\r\n]+/g;
const HAS_CONTENT = /[\p{L}\p{N}]/u;

/**
 * Calls `visit` with every sentence of the text. A sentence ends with a full stop, a question or
 * exclamation mark, their counterparts in other scripts, or a line break; common abbreviations,
 * initials and list numbers do not end one. The counter and the readability tool share these rules.
 */
export function eachSentence(text: string, visit: (from: number, to: number) => void): void {
  let start = 0;
  const give = (end: number) => {
    let from = start;
    let to = end;
    while (from < to && /\s/.test(text[from])) from += 1;
    while (to > from && /\s/.test(text[to - 1])) to -= 1;
    if (HAS_CONTENT.test(text.slice(from, to))) visit(from, to);
  };
  TERMINATOR.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TERMINATOR.exec(text)) !== null) {
    const end = match.index + match[0].length;
    if (match[0][0] === "." && match[0].replace(/["'”’»)\]]/g, "") === "." && end < text.length) {
      // A single full stop that is not at the very end: look at the word before it.
      let wordStart = match.index;
      while (wordStart > start && !/\s/.test(text[wordStart - 1])) wordStart -= 1;
      const before = text.slice(wordStart, match.index).replace(/^[("'“‘„«[]+/, "");
      const lower = before.toLowerCase();
      if (ABBREVIATIONS.has(lower) || /^\p{L}$/u.test(before)) continue;
      if (TRAILING.has(lower) && !/^\s+["'“‘„«([]*\p{Lu}/u.test(text.slice(end, end + 8))) continue;
      // "No. 5" is an abbreviation; a plain "No." ends a sentence.
      if (lower === "no" && /^\s*\d/.test(text.slice(end, end + 8))) continue;
      // "1." at the start of a line is a list marker, not a sentence.
      if (/^\d{1,3}$/.test(before) && !HAS_CONTENT.test(text.slice(start, wordStart))) continue;
    }
    give(end);
    start = end;
  }
  if (start < text.length) give(text.length);
}

export function countSentences(text: string): number {
  let count = 0;
  eachSentence(text, () => {
    count += 1;
  });
  return count;
}

export function sentenceSpans(text: string): Span[] {
  const spans: Span[] = [];
  eachSentence(text, (from, to) => spans.push({ from, to }));
  return spans;
}
