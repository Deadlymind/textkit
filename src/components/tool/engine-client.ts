"use client";

import { useEffect, useState } from "react";
import { jobSize, runJob, type Job, type JobResult } from "@/lib/text/engine";

/**
 * Sends jobs to the text engine in a Web Worker. Only the newest request matters: a job that
 * is still waiting is dropped when another arrives, and a job that has been running for a
 * while is cancelled by restarting the worker, so the page always answers to the latest input.
 */

class Superseded extends Error {}

interface Ticket {
  id: number;
  job: Job;
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
}

const TIME_LIMIT_MS = 30_000;
const RESTART_AFTER_MS = 350;

let worker: Worker | null = null;
let workerUnavailable = false;
let running: (Ticket & { started: number; timer: ReturnType<typeof setTimeout> }) | null = null;
let waiting: Ticket | null = null;
let sequence = 0;

function stopWorker() {
  worker?.terminate();
  worker = null;
}

function getWorker(): Worker | null {
  if (worker) return worker;
  if (workerUnavailable || typeof Worker === "undefined") return null;
  try {
    const created = new Worker(new URL("../../lib/text/engine.worker.ts", import.meta.url), { type: "module" });
    created.onmessage = (event: MessageEvent<{ id: number; result?: unknown; error?: string }>) => {
      if (!running || running.id !== event.data.id) return;
      const done = running;
      clearTimeout(done.timer);
      running = null;
      if (event.data.error !== undefined) done.reject(new Error(event.data.error));
      else done.resolve(event.data.result);
      pump();
    };
    created.onerror = () => {
      // The worker script could not load or crashed: finish this job, and all later ones, on the main thread.
      workerUnavailable = true;
      stopWorker();
      const failed = running;
      running = null;
      if (failed) {
        clearTimeout(failed.timer);
        inline(failed);
      }
      pump();
    };
    worker = created;
    return created;
  } catch {
    workerUnavailable = true;
    return null;
  }
}

function inline(ticket: Ticket) {
  try {
    ticket.resolve(runJob(ticket.job));
  } catch (error) {
    ticket.reject(error instanceof Error ? error : new Error(String(error)));
  }
}

function pump() {
  if (running || !waiting) return;
  const ticket = waiting;
  waiting = null;
  const target = getWorker();
  if (!target) {
    inline(ticket);
    return;
  }
  const timer = setTimeout(() => {
    if (running?.id !== ticket.id) return;
    running = null;
    stopWorker();
    ticket.reject(new Error("This took too long and was stopped. Try a shorter text or a simpler pattern."));
    pump();
  }, TIME_LIMIT_MS);
  running = { ...ticket, started: Date.now(), timer };
  target.postMessage({ id: ticket.id, job: ticket.job });
}

export function submitJob<J extends Job>(job: J): Promise<JobResult<J>> {
  return new Promise<JobResult<J>>((resolve, reject) => {
    waiting?.reject(new Superseded());
    waiting = { id: ++sequence, job, resolve: resolve as (value: unknown) => void, reject };
    if (running && Date.now() - running.started > RESTART_AFTER_MS) {
      // The current job is slow and its answer is no longer wanted.
      clearTimeout(running.timer);
      running.reject(new Superseded());
      running = null;
      stopWorker();
    }
    pump();
  });
}

export interface JobState<J extends Job> {
  result: JobResult<J> | undefined;
  error: string | undefined;
  /** True while a newer answer is on its way. */
  pending: boolean;
}

/**
 * Run `job` whenever it changes (pass a memoised object) and return the latest answer. The
 * previous answer stays visible while a new one is computed, so the output does not flicker.
 */
export function useJob<J extends Job>(job: J): JobState<J> {
  const [settled, setSettled] = useState<{ job: J; result?: JobResult<J>; error?: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Wait for a pause in typing; a little longer when the text is big.
    const delay = jobSize(job) > 200_000 ? 320 : 110;
    const timer = setTimeout(() => {
      submitJob(job).then(
        (result) => {
          if (!cancelled) setSettled({ job, result });
        },
        (error: unknown) => {
          if (cancelled || error instanceof Superseded) return;
          setSettled({ job, error: error instanceof Error ? error.message : String(error) });
        },
      );
    }, delay);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [job]);

  return {
    result: settled?.result,
    error: settled?.job === job ? settled.error : undefined,
    pending: settled?.job !== job,
  };
}
