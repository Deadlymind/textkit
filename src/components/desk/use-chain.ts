"use client";

import { useDeferredValue, useMemo } from "react";
import type { Job } from "@/lib/text/engine";
import type { Finding } from "@/lib/text/findings";
import { carry } from "@/lib/text/marks";
import type { Stage, Step } from "@/lib/text/steps";
import { useJob } from "./use-job";

type ChainJob = Extract<Job, { tool: "chain" }>;
type ReadJob = Extract<Job, { tool: "read" }>;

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

const nothing: readonly Finding[] = [];

/**
 * What stands out in a text. Reading waits for a pause in the typing; until then the marks that
 * are known move along with their words.
 */
export function useReading(lane: string, text: string): { findings: readonly Finding[]; pending: boolean } {
  const settled = useDeferredValue(text);
  const job = useMemo<ReadJob>(() => ({ tool: "read", text: settled }), [settled]);
  const { result, of, pending } = useJob(lane, job);
  const findings = useMemo(() => {
    if (!result || !of) return nothing;
    if (of.text === text) return result;
    return result.map((finding) => ({ ...finding, places: carry(finding.places, of.text, text) })).filter((finding) => finding.places.length > 0);
  }, [result, of, text]);
  return { findings, pending: pending || settled !== text };
}
