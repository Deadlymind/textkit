"use client";

import { useEffect, useMemo, useState } from "react";
import { isQuick, type Job, type JobResult } from "@/lib/text/engine";
import { ask, attempt, type Reply } from "./engine-client";

export interface Run<J extends Job, R = JobResult<J>> {
  /** The answer, or the one before it while a new one is on its way. */
  result: R | null;
  /** The question that the answer belongs to. */
  of: J | null;
  pending: boolean;
  error: string | null;
}

/** True once something has been pending for longer than a moment: "Working…" should not flash with every letter. */
export function useSlow(pending: boolean): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setSlow(true), 300);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [pending]);
  return pending && slow;
}

const idle: Run<never, never> = { result: null, of: null, pending: false, error: null };

/**
 * The answer of the engine to a job. Quick jobs are answered at once, so the page never flickers;
 * the rest goes to the worker. Keep the job in a `useMemo`: a new object is a new question.
 */
export function useJob<J extends Job>(lane: string, job: J | null): Run<J> {
  const quick = job !== null && isQuick(job);
  const now = useMemo(() => (job && quick ? attempt(job) : null), [job, quick]);
  const [later, setLater] = useState<{ job: J; reply: Reply<J> } | null>(null);
  useEffect(() => {
    if (!job || quick) return;
    return ask(lane, job, (reply) => setLater({ job, reply }));
  }, [lane, job, quick]);

  if (!job) return idle;
  const reply = quick ? now : (later?.reply ?? null);
  const pending = !quick && later?.job !== job;
  const of = quick ? job : (later?.job ?? null);
  if (!reply) return { result: null, of: null, pending, error: null };
  return reply.ok ? { result: reply.result, of, pending, error: null } : { result: null, of: null, pending, error: pending ? null : reply.error };
}
