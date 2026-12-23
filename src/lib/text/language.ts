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
  let best: string | null = null;
  let bestScore = 0;
  let next = 0;
  for (const language of stopWordLanguages) {
    const list = stopWords(language);
    let score = 0;
    for (const word of words) if (list.has(word)) score += 1;
    if (score > bestScore) {
      next = bestScore;
      best = language;
      bestScore = score;
    } else next = Math.max(next, score);
  }
  // A few words are enough when they are common ones, and when no other language has as many of them.
  // Russian and Ukrainian may tie: their letters decide.
  const alone = bestScore > next || (words.length > 9 && (best === "ru" || best === "uk"));
  const enough = words.length < 10 ? bestScore > 1 && bestScore >= words.length * 0.3 : bestScore > 2 && bestScore >= words.length * 0.12;
  if (!enough || !alone) return null;
  // Russian and Ukrainian share many small words, but not these letters.
  if (best === "ru" && /[іїєґ]/i.test(start) && !/[ыэъё]/i.test(start)) return "uk";
  if (best === "uk" && /[ыэъё]/i.test(start) && !/[іїєґ]/i.test(start)) return "ru";
  return best;
}
