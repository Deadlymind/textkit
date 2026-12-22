import { stopWordLanguages, stopWords } from "./stopwords";

const SAMPLE = 6000;

/**
 * The language of a text, guessed from its alphabet and its common words. Null when the text is
 * too short to tell or in a language without a list. Quotes, doubled words and the reading ease
 * depend on the language of the text, not on the language of the page.
 */
export function guessLanguage(text: string): string | null {
  const start = text.slice(0, SAMPLE);
  const count = (pattern: RegExp) => start.match(pattern)?.length ?? 0;
  const letters = count(/\p{L}/gu);
  if (letters === 0) return null;
  if (count(/[\p{Script=Hiragana}\p{Script=Katakana}]/gu) > letters * 0.1) return "ja";
  if (count(/\p{Script=Hangul}/gu) > letters * 0.3) return "ko";
  if (count(/\p{Script=Han}/gu) > letters * 0.3) return "zh";

  const words = start.toLowerCase().replace(/’/g, "'").match(/[\p{L}\p{M}]+(?:'[\p{L}\p{M}]+)*/gu) ?? [];
  if (words.length < 6) return null;
  let best: string | null = null;
  let bestScore = 0;
  for (const language of stopWordLanguages) {
    const list = stopWords(language);
    let score = 0;
    for (const word of words) if (list.has(word)) score += 1;
    if (score > bestScore) {
      best = language;
      bestScore = score;
    }
  }
  if (bestScore < 3 || bestScore / words.length < 0.12) return null;
  // Russian and Ukrainian share many small words, but not these letters.
  if (best === "ru" && /[іїєґ]/i.test(start) && !/[ыэъё]/i.test(start)) return "uk";
  if (best === "uk" && /[ыэъё]/i.test(start) && !/[іїєґ]/i.test(start)) return "ru";
  return best;
}
