import { locale, t } from "@/i18n";
import { formatDuration } from "@/lib/text/count";

export function number(value: number, digits = 0) {
  return value.toLocaleString(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits });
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
  const unit = (count: number, key: string) => number(count) + " " + t(key);
  const trailing = (count: number, key: string) => count ? " " + unit(count, key) : "";
  if (hours) return unit(hours, "hr") + trailing(minutes % 60, "min");
  if (minutes) return unit(minutes, "min") + trailing(s % 60, "sec");
  return unit(s, "sec");
}

// Only look up engine diagnostics. Never use the text being processed as a key.
export function diagnostic(message: string, fallback = "Could not process this text.") {
  if (locale() === "en") return message;
  const translated = t(message);
  return translated === message ? t(fallback) : translated;
}
