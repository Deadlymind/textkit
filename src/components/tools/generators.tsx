"use client";

import { Dices } from "lucide-react";
import { useCallback, useMemo, type ReactNode } from "react";
import { useDesk } from "@/components/desk/desk";
import { shownLength } from "@/components/desk/files";
import { Sheet } from "@/components/desk/sheet";
import { useJob, useSlow } from "@/components/desk/use-job";
import o from "@/components/options/options.module.css";
import { freshSeed } from "@/components/options/types";
import { Button } from "@/components/ui/button";
import { Check, Choice, Group, NumberBox } from "@/components/ui/fields";
import { t } from "@/i18n";
import { diagnostic, number } from "@/lib/presentation";
import type { Job } from "@/lib/text/engine";
import { loremLimits, randomLimits, type LoremOptions, type RandomOptions } from "@/lib/text/generate";
import { useLocale } from "@/use-locale";
import { Actions } from "./actions";
import { Bench } from "./bench";
import s from "./generators.module.css";
import { PathBar } from "./path-bar";
import { StepBench, useStepBench } from "./step-bench";
import { lengthOf } from "./text-pane";
import { useAddress } from "./use-address";
import { useTextIntake } from "./use-text";

const kinds = ["lorem", "slug", "random"] as const;
type Kind = (typeof kinds)[number];
const names: Record<Kind, string> = { lorem: "Lorem ipsum", slug: "Slug from a title", random: "Random text" };
const isKind = (value: string): value is Kind => kinds.some((kind) => kind === value);

const usual: Record<LoremOptions["unit"], number> = { paragraphs: 3, sentences: 5, words: 50 };

function LoremPanel({ options, onChange }: { options: LoremOptions; onChange: (change: Partial<LoremOptions>) => void }) {
  return (
    <>
      <Choice
        label={t("Make")}
        value={options.unit}
        options={[
          { value: "paragraphs", label: t("Paragraphs") },
          { value: "sentences", label: t("Sentences") },
          { value: "words", label: t("Words") },
        ]}
        onChange={(unit) => onChange({ unit, count: usual[unit] })}
      />
      <NumberBox label={t("How many")} value={options.count} min={1} max={loremLimits[options.unit]} onChange={(count) => onChange({ count })} />
      <Group title={t("Details")}>
        <Check label={t("Start with “Lorem ipsum dolor sit amet”")} checked={options.startWithLorem} onChange={(startWithLorem) => onChange({ startWithLorem })} />
        <Check label={t("Wrap paragraphs in <p> tags")} checked={options.html} onChange={(html) => onChange({ html })} />
      </Group>
    </>
  );
}

function RandomPanel({ options, onChange }: { options: RandomOptions; onChange: (change: Partial<RandomOptions>) => void }) {
  const words = options.kind === "words";
  return (
    <>
      <Choice
        label={t("Made of")}
        value={options.kind}
        options={[
          { value: "characters", label: t("Characters") },
          { value: "words", label: t("Words") },
        ]}
        onChange={(kind) => onChange({ kind, length: kind === "words" ? 8 : 32 })}
      />
      <NumberBox label={words ? t("Words per line") : t("Characters per line")} value={options.length} min={1} max={randomLimits.length} onChange={(length) => onChange({ length })} />
      <NumberBox label={t("Lines")} value={options.lines} min={1} max={randomLimits.lines} onChange={(lines) => onChange({ lines })} />
      <Group title={t("Made with")}>
        <Check label={t("a–z")} checked={options.lowercase} onChange={(lowercase) => onChange({ lowercase })} />
        <Check label={words ? t("Capitals") : t("A–Z")} checked={options.uppercase} onChange={(uppercase) => onChange({ uppercase })} />
        {words ? null : (
          <>
            <Check label={t("0–9")} checked={options.digits} onChange={(digits) => onChange({ digits })} />
            <Check label={t("Symbols")} checked={options.symbols} onChange={(symbols) => onChange({ symbols })} />
            <Check label={t("Spaces")} checked={options.spaces} onChange={(spaces) => onChange({ spaces })} />
          </>
        )}
      </Group>
      <p className={o.about}>{t("For test data and mock-ups only. This generator is predictable, so do not use it for passwords or keys.")}</p>
    </>
  );
}

/** A text out of nothing: it needs no sheet to start from. */
function Maker({ kind, lead }: { kind: "lorem" | "random"; lead: ReactNode }) {
  const language = useLocale();
  const desk = useDesk();
  const { optionsOf } = desk;
  const { field } = useTextIntake(false);
  const lorem = useMemo(() => optionsOf("lorem"), [optionsOf]);
  const random = useMemo(() => optionsOf("random"), [optionsOf]);
  const job = useMemo<Extract<Job, { tool: "lorem" | "random" }>>(() => {
    if (kind === "lorem") return { tool: "lorem", options: lorem };
    if (language === "en" || random.kind !== "words") return { tool: "random", options: random };
    const vocabulary = t("sky river garden forest sun moon book music sea light tree road house star mountain rain flower wind cloud bird window stone sand night boat bridge apple leaf water day train city").toLocaleLowerCase(language).split(/\s+/);
    return { tool: "random", options: { ...random, language, vocabulary } };
  }, [kind, lorem, random, language]);
  const { result, pending, error } = useJob("maker", job);
  const output = result?.output ?? "";
  const slow = useSlow(pending);

  return (
    <>
      {field}
      <PathBar base="" stages={[]} instead={t("This makes a text out of nothing. Yours stays on the desk.")} />
      <Bench
        layout="make"
        result={{
          id: "result",
          name: t(names[kind]),
          note: slow ? t("Working…") : lengthOf(output),
          extra: (
            <Button kind="quiet" icon={Dices} onClick={() => desk.setOptions(kind, { seed: freshSeed() })}>
              {t("New text")}
            </Button>
          ),
          body: error ? (
            <p className={s.error} role="alert">
              {diagnostic(error)}
            </p>
          ) : (
            <Sheet label={t(names[kind])} text={output.slice(0, shownLength)} even={kind === "random" && random.kind === "characters"}>
              {output.length > shownLength ? <p className={s.below}>{t("Showing the first {limit} of {total} characters. Copy and download include everything.", { limit: number(shownLength), total: number(output.length) })}</p> : null}
            </Sheet>
          ),
        }}
        optionsName={t("What to make")}
        options={
          <div className={o.panel}>
            {lead}
            {kind === "lorem" ? <LoremPanel options={lorem} onChange={(change) => desk.setOptions("lorem", change)} /> : <RandomPanel options={random} onChange={(change) => desk.setOptions("random", change)} />}
          </div>
        }
        actions={
          <Actions
            slug="text-generator"
            output={output}
            file={kind === "lorem" ? "lorem-ipsum.txt" : "random-text.txt"}
            about={t("The new text takes the place of the one on the desk. Undo brings that one back.")}
            onContinue={() => desk.put(output)}
          />
        }
      />
    </>
  );
}

function Slugs({ lead }: { lead: ReactNode }) {
  const bench = useStepBench("text-generator", "slug");
  return (
    <StepBench
      bench={bench}
      lead={lead}
      about="slugs"
      views={["plain"]}
      evenResult
      textName={t("Titles, one per line")}
      resultName={t("Slugs")}
      placeholder={t("Type or paste a title. Each line becomes its own slug…")}
    />
  );
}

export function Generators() {
  const desk = useDesk();
  const { setOptions, edit, ready } = desk;
  const open = desk.state.steps.find((step) => step.id === desk.editing)?.tool === "slug";
  const kind = open ? "slug" : desk.optionsOf("generator").make;
  const apply = useCallback(
    (value: string) => {
      if (!isKind(value)) return;
      edit(null);
      setOptions("generator", { make: value });
    },
    [edit, setOptions],
  );
  useAddress("mode", kind, "lorem", apply, ready);
  const lead = <Choice label={t("Generator")} value={kind} options={kinds.map((value) => ({ value, label: t(names[value]) }))} onChange={apply} columns={1} />;
  return kind === "slug" ? <Slugs lead={lead} /> : <Maker key={kind} kind={kind} lead={lead} />;
}
