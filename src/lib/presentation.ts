import { locale, t } from "@/i18n";
import { formatDuration } from "@/lib/text/count";
import type { PatternProblem } from "@/lib/text/replace";

export function number(value: number, digits = 0) {
  return value.toLocaleString(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** Let the locale choose the noun ending as well as the grouping and spacing. */
export function byteCount(bytes: number) {
  if (locale() === "id") return number(bytes) + " " + t("bytes");
  return bytes.toLocaleString(locale(), { style: "unit", unit: "byte", unitDisplay: "long" });
}

export function percent(value: number, digits: number) {
  return (value / 100).toLocaleString(locale(), { style: "percent", minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function statistic(label: string, value: string | number) {
  const lang = locale();
  const separator = lang === "fr" ? " : " : lang === "zh" || lang === "ja" ? "：" : ": ";
  return t(label) + separator + (typeof value === "number" ? number(value) : value);
}

export function duration(seconds: number) {
  if (locale() === "en") return formatDuration(seconds);
  const s = Math.round(seconds);
  const minutes = Math.floor(s / 60);
  const hours = Math.floor(minutes / 60);
  const lang = locale();
  const unit = (count: number, key: string) => {
    if (lang === "ur" && key === "hr" && count === 1) return number(count) + " " + t("hour");
    const space = ["zh", "ja", "ko"].includes(lang) ? "" : " ";
    return number(count) + space + t(key);
  };
  const trailing = (count: number, key: string) => count ? " " + unit(count, key) : "";
  if (hours) return unit(hours, "hr") + trailing(minutes % 60, "min");
  if (minutes) return unit(minutes, "min") + trailing(s % 60, "sec");
  return unit(s, "sec");
}

export const TOO_LONG = "This took too long and was stopped. Try a shorter text or a simpler pattern.";
export const FAILED = "Could not process this text.";
/** What is wrong with a pattern. Every browser has other words for it, and most only have English ones. */
const PROBLEMS: Record<PatternProblem, string> = {
  openGroup: "A ( is never closed. To look for the sign itself, write \\(",
  closeGroup: "A ) was never opened. To look for the sign itself, write \\)",
  openClass: "A [ is never closed. To look for the sign itself, write \\[",
  range: "A range in [ ] runs backwards. It goes upwards, as in [a-z]",
  repeat: "Nothing stands in front of * + ? or {2} to be repeated. To look for the sign itself, write \\*",
  order: "The first number has to be the smaller one, as in {2,5}",
  groupName: "A group cannot have this name. Try letters only, as in (?<year>…)",
  property: "This kind of character does not exist. Try \\p{L} for letters or \\p{N} for numbers",
  ending: "A \\ at the end belongs to nothing. To look for the sign itself, write \\\\",
  other: "This pattern cannot be read. Check its brackets and signs.",
};
const isProblem = (message: string): message is PatternProblem => Object.hasOwn(PROBLEMS, message);

/** An error of the engine in the visitor's language. The text being worked on is never looked up. */
export function diagnostic(message: string): string {
  if (isProblem(message)) return t(PROBLEMS[message]);
  return t(message === TOO_LONG ? TOO_LONG : FAILED);
}
