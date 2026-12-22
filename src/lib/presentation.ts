import { locale, t } from "@/i18n";
import { formatDuration } from "@/lib/text/count";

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
/** What Chrome says about a broken pattern. Other browsers use words of their own, which only those see who read English. */
const explained = new Set([
  TOO_LONG,
  "Unterminated group",
  "Unmatched ')'",
  "Unterminated character class",
  "Range out of order in character class",
  "Nothing to repeat",
  "numbers out of order in {} quantifier",
  "Invalid group",
  "Invalid capture group name",
  "\\ at end of pattern",
]);

/** An error of the engine in the visitor's language. Only these are looked up: the text being worked on is never a key. */
export function diagnostic(message: string, fallback = FAILED): string {
  if (locale() === "en") return message;
  return t(explained.has(message) ? message : fallback);
}
