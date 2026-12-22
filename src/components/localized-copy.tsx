"use client";

import { t } from "@/i18n";
import { useLocale } from "@/use-locale";

/** Translate a sentence as a unit so the emphasized words can move with the language. */
export function LocalizedCopy({ text, highlight }: { text: string; highlight?: "text" | "Send to" }) {
  useLocale();
  const sentence = t(text);
  if (highlight) {
    const word = t(highlight);
    const at = sentence.lastIndexOf(word);
    if (at < 0) return <span translate="no">{sentence}</span>;
    return (
      <span translate="no">
        {sentence.slice(0, at)}
        {highlight === "text" ? <em className="text-brand">{word}</em> : <span className="font-medium text-foreground">{word}</span>}
        {sentence.slice(at + word.length)}
      </span>
    );
  }
  return (
    <span translate="no">
      {sentence.split(/(\\[nt]|<p>)/g).map((part, index) =>
        index % 2 ? <code key={index} dir="ltr" className="font-mono [unicode-bidi:isolate]">{part}</code> : part
      )}
    </span>
  );
}
