"use client";

import { useDeferredValue, useMemo } from "react";
import type { Job } from "@/lib/text/engine";
import type { Finding } from "@/lib/text/findings";
import { carry, type Layer } from "@/lib/text/marks";
import type { Stage, Step } from "@/lib/text/steps";
import type { Touched } from "@/lib/text/touched";
import { markedLength } from "./sheet";
import { useJob } from "./use-job";

type ChainJob = Extract<Job, { tool: "chain" }>;
type ReadJob = Extract<Job, { tool: "read" }>;
type TouchedJob = Extract<Job, { tool: "touched" }>;

export interface ChainRun {
  /** The text after the last step. */
  text: string;
  /**
   * How many of the steps this text has behind it: all of them, but fewer while they are still being
   * worked out, and none after an error. Whoever types into it goes on from there.
   */
  folded: number;
  stages: readonly Stage[];
  pending: boolean;
  error: string | null;
}

const none: readonly Stage[] = [];

/** A text run through steps. Without steps it is the text itself, at once. */
export function useChain(lane: string, base: string, steps: readonly Step[], language: string): ChainRun {
  const job = useMemo<ChainJob | null>(() => (steps.length ? { tool: "chain", text: base, steps, language } : null), [base, steps, language]);
  const { result, of, pending, error } = useJob(lane, job);
  if (!job) return { text: base, folded: 0, stages: none, pending: false, error: null };
  if (!result || !of) return { text: base, folded: 0, stages: none, pending, error };
  const behind = of.steps.every((step, index) => step === steps[index]) ? of.steps.length : steps.length;
  return { text: result.output, folded: behind, stages: result.stages, pending, error };
}

/** Marks of a text that has changed since. */
const moved = <L extends Layer>(layers: readonly L[], before: string, after: string): readonly L[] =>
  before === after ? layers : layers.map((layer) => ({ ...layer, places: carry(layer.places, before, after) })).filter((layer) => layer.places.length > 0);

const nothing: readonly Finding[] = [];

/**
 * What stands out in a text. Reading waits for a pause in the typing; until then the marks that
 * are known move along with their words.
 */
export function useReading(lane: string, text: string): { findings: readonly Finding[]; pending: boolean } {
  const settled = useDeferredValue(text);
  const job = useMemo<ReadJob>(() => ({ tool: "read", text: settled }), [settled]);
  const { result, of, pending } = useJob(lane, job);
  const findings = useMemo(() => (result && of ? moved(result, of.text, text) : nothing), [result, of, text]);
  return { findings, pending: pending || settled !== text };
}

const unmarked: readonly Touched[] = [];

/** Where a step changes its text. The marks move along while somebody types, as above. */
export function useTouched(lane: string, text: string, step: Step, language: string): readonly Touched[] {
  const settled = useDeferredValue(text);
  const job = useMemo<TouchedJob | null>(() => (settled.length <= markedLength ? { tool: "touched", text: settled, step, language } : null), [settled, step, language]);
  const { result, of } = useJob(lane, job);
  return useMemo(() => (result && of ? moved(result, of.text, text) : unmarked), [result, of, text]);
}
