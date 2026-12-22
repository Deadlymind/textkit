"use client";

import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { useCallback, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { LocalizedCopy } from "@/components/localized-copy";
import { Button } from "@/components/ui/button";
import type { Job } from "@/lib/text/engine";
import { defaultLoremOptions, defaultRandomOptions, defaultSlugOptions, loremLimits, randomLimits, type LoremOptions, type RandomOptions, type SlugOptions } from "@/lib/text/generate";
import { Check, Field, NumberField, Options, Segmented } from "./controls";
import { useJob } from "./engine-client";
import { freshSeed } from "./io";
import { InputPanel, OutputPanel } from "./panels";
import { titlesSample } from "./samples";
import { useWorkingText } from "./text-store";
import { UrlParam, writeUrlParam } from "./url-param";

type Mode = "lorem" | "slug" | "random";
const modes: { value: Mode; label: string }[] = [
  { value: "lorem", label: "Lorem ipsum" },
  { value: "slug", label: "Slug from a title" },
  { value: "random", label: "Random text" },
];

export function GenerateTool() {
  const lang = useLocale();
  const [text, setText] = useWorkingText();
  const [mode, setMode] = useState<Mode>("lorem");
  const [lorem, setLorem] = useState<LoremOptions>(defaultLoremOptions);
  const [slug, setSlug] = useState<SlugOptions>(defaultSlugOptions);
  const [random, setRandom] = useState<RandomOptions>(defaultRandomOptions);
  const fromUrl = useCallback((value: string) => {
    if (modes.some((m) => m.value === value)) setMode(value as Mode);
  }, []);

  const job = useMemo<Extract<Job, { tool: "lorem" | "slug" | "random" }>>(() => {
    if (mode === "lorem") return { tool: "lorem", options: lorem };
    if (mode === "slug") return { tool: "slug", text, options: slug };
    if (lang === "en" || random.kind !== "words") return { tool: "random", options: random };
    const vocabulary = t("sky river garden forest sun moon book music sea light tree road house star mountain rain flower wind cloud bird window stone sand night boat bridge apple leaf water day train city").toLocaleLowerCase(lang).split(/\s+/);
    return { tool: "random", options: { ...random, language: lang, vocabulary } };
  }, [mode, lorem, slug, random, text, lang]);
  const { result, pending, error } = useJob(job);
  const output = result?.output ?? "";

  return (
    <div className="flex flex-col gap-4">
      <UrlParam name="mode" onValue={fromUrl} />
      <Options>
        <Segmented
          label="Generator"
          value={mode}
          onChange={(next) => {
            setMode(next);
            writeUrlParam("mode", next);
          }}
          options={modes}
        />
        <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-3">
          {mode === "lorem" ? (
            <>
              <Field label="Make">
                {() => (
                  <Segmented
                    label="Unit"
                    value={lorem.unit}
                    onChange={(unit) => setLorem((o) => ({ ...o, unit, count: unit === "words" ? 50 : unit === "sentences" ? 5 : 3 }))}
                    options={[
                      { value: "paragraphs", label: "Paragraphs" },
                      { value: "sentences", label: "Sentences" },
                      { value: "words", label: "Words" },
                    ]}
                  />
                )}
              </Field>
              <NumberField className="w-28" label="How many" value={lorem.count} min={1} max={loremLimits[lorem.unit]} onChange={(count) => setLorem((o) => ({ ...o, count }))} />
              <div className="flex flex-col gap-2 pb-1">
                <Check checked={lorem.startWithLorem} onChange={(startWithLorem) => setLorem((o) => ({ ...o, startWithLorem }))} label="Start with “Lorem ipsum dolor sit amet”" />
                <Check checked={lorem.html} onChange={(html) => setLorem((o) => ({ ...o, html }))} label={<LocalizedCopy text="Wrap paragraphs in &lt;p&gt; tags" />} />
              </div>
              <Button type="button" variant="outline" className="ml-auto" onClick={() => setLorem((o) => ({ ...o, seed: freshSeed() }))}>
                <RefreshCw /> New text
              </Button>
            </>
          ) : null}
          {mode === "slug" ? (
            <>
              <Field label="Join words with">
                {() => (
                  <Segmented
                    label="Separator"
                    value={slug.separator}
                    onChange={(separator) => setSlug((o) => ({ ...o, separator }))}
                    options={[
                      { value: "-", label: "Hyphen -" },
                      { value: "_", label: "Underscore _" },
                    ]}
                  />
                )}
              </Field>
              <NumberField className="w-32" label="Longest slug (0 = any)" value={slug.maxLength} min={0} max={500} onChange={(maxLength) => setSlug((o) => ({ ...o, maxLength }))} />
              <div className="grid gap-x-6 gap-y-2 pb-1 sm:grid-cols-3">
                <Check checked={slug.lowercase} onChange={(lowercase) => setSlug((o) => ({ ...o, lowercase }))} label="Lower case" />
                <Check checked={slug.asciiOnly} onChange={(asciiOnly) => setSlug((o) => ({ ...o, asciiOnly }))} label="Only a–z and 0–9" />
                <Check checked={slug.removeStopWords} onChange={(removeStopWords) => setSlug((o) => ({ ...o, removeStopWords }))} label="Drop small words (the, of…)" />
              </div>
            </>
          ) : null}
          {mode === "random" ? (
            <>
              <Field label="Made of">
                {() => (
                  <Segmented
                    label="Kind of random text"
                    value={random.kind}
                    onChange={(kind) => setRandom((o) => ({ ...o, kind, length: kind === "words" ? 8 : 32 }))}
                    options={[
                      { value: "characters", label: "Characters" },
                      { value: "words", label: "Words" },
                    ]}
                  />
                )}
              </Field>
              <NumberField className="w-32" label={random.kind === "words" ? "Words per line" : "Characters per line"} value={random.length} min={1} max={randomLimits.length} onChange={(length) => setRandom((o) => ({ ...o, length }))} />
              <NumberField className="w-24" label="Lines" value={random.lines} min={1} max={randomLimits.lines} onChange={(lines) => setRandom((o) => ({ ...o, lines }))} />
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 pb-1 sm:grid-cols-3">
                <Check checked={random.lowercase} onChange={(lowercase) => setRandom((o) => ({ ...o, lowercase }))} label="a–z" />
                <Check checked={random.uppercase} onChange={(uppercase) => setRandom((o) => ({ ...o, uppercase }))} label={random.kind === "words" ? "Capitals" : "A–Z"} />
                {random.kind === "characters" ? (
                  <>
                    <Check checked={random.digits} onChange={(digits) => setRandom((o) => ({ ...o, digits }))} label="0–9" />
                    <Check checked={random.symbols} onChange={(symbols) => setRandom((o) => ({ ...o, symbols }))} label="Symbols" />
                    <Check checked={random.spaces} onChange={(spaces) => setRandom((o) => ({ ...o, spaces }))} label="Spaces" />
                  </>
                ) : null}
              </div>
              <Button type="button" variant="outline" className="ml-auto" onClick={() => setRandom((o) => ({ ...o, seed: freshSeed() }))}>
                <RefreshCw /> New text
              </Button>
            </>
          ) : null}
        </div>
        {mode === "random" ? <p className="mt-3 text-xs text-muted-foreground">For test data and mock-ups only. This generator is predictable, so do not use it for passwords or keys.</p> : null}
      </Options>

      {mode === "slug" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <InputPanel label="Titles, one per line" value={text} onChange={setText} sample={titlesSample} placeholder="Type or paste a title. Each line becomes its own slug…" />
          <OutputPanel label="Slugs" value={output} pending={pending} error={error} filename="textkit-slugs.txt" current="text-generator" />
        </div>
      ) : (
        <OutputPanel
          label={mode === "lorem" ? "Lorem ipsum" : "Random text"}
          value={output}
          pending={pending}
          error={error}
          filename={mode === "lorem" ? "lorem-ipsum.txt" : "random-text.txt"}
          current="text-generator"
          editorClassName="min-h-96"
        />
      )}
    </div>
  );
}
