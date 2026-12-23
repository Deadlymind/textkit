import { plural, t } from "@/i18n";
import { curls, type Finding, type FindingKind } from "./text/findings";

/** What the reader says about a finding, and what the button next to it does. */
export interface Note {
  title: string;
  action: string;
}

const words: Record<FindingKind, (n: number) => Note> = {
  html: (n) => ({ title: plural(n, "{count} HTML tag", "{count} HTML tags"), action: t("Keep only the text") }),
  hidden: (n) => ({ title: plural(n, "{count} hidden character", "{count} hidden characters"), action: n === 1 ? t("Remove it") : t("Remove them") }),
  lookAlikes: (n) => ({ title: plural(n, "{count} look-alike letter", "{count} look-alike letters"), action: n === 1 ? t("Put the right one in") : t("Put the right ones in") }),
  capitals: () => ({ title: t("Everything in capitals"), action: t("Use sentence case") }),
  hardWraps: (n) => ({ title: plural(n, "{count} line cut in mid-sentence", "{count} lines cut in mid-sentence"), action: t("Join them up") }),
  punctuationSpaces: (n) => ({ title: plural(n, "{count} gap before a full stop or comma", "{count} gaps before full stops or commas"), action: n === 1 ? t("Close the gap") : t("Close the gaps") }),
  doubledWords: (n) => ({ title: plural(n, "{count} word typed twice", "{count} words typed twice"), action: n === 1 ? t("Remove one") : t("Remove the copies") }),
  doubleSpaces: (n) => ({ title: plural(n, "{count} double space", "{count} double spaces"), action: n === 1 ? t("Make it single") : t("Make them single") }),
  lineEnds: (n) => ({ title: plural(n, "{count} line ends in spaces", "{count} lines end in spaces"), action: t("Trim the ends") }),
  mixedQuotes: () => ({ title: t("Curly and straight quotes mixed"), action: t("Straighten them") }),
  doubledLines: (n) => ({ title: plural(n, "{count} doubled line", "{count} doubled lines"), action: n === 1 ? t("Remove the copy") : t("Remove the copies") }),
  blankGaps: (n) => ({ title: plural(n, "{count} wide gap", "{count} wide gaps"), action: t("Close to one blank line") }),
  addresses: (n) => ({ title: plural(n, "{count} email address", "{count} email addresses"), action: t("Copy as a list") }),
};

export function noteOn({ kind, count, fix }: Pick<Finding, "kind" | "count" | "fix">): Note {
  const note = words[kind](count);
  return kind === "mixedQuotes" && curls(fix) ? { ...note, action: t("Curl them all") } : note;
}
