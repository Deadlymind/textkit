import { isQuick, runJob, type Job, type JobResult } from "@/lib/text/engine";
import { hasPattern } from "@/lib/text/steps";

/**
 * The way to the worker. Every part of a page that needs an answer has a lane of its own: a newer
 * job takes the place of an older one in the same lane and never disturbs the others.
 */
export type Reply<J extends Job = Job> = { ok: true; result: JobResult<J> } | { ok: false; error: string };

interface Ticket {
  id: number;
  lane: string;
  job: Job;
  done: (reply: Reply) => void;
}

export const TOO_LONG = "This took too long and was stopped. Try a shorter text or a simpler pattern.";
const FAILED = "Could not process this text.";
const PATIENCE = 30_000;
const PATTERN_PATIENCE = 8_000;
/** How long an answer that nobody wants any more may still take before the worker starts afresh. */
const GRACE = 300;

let worker: Worker | null = null;
let broken = false;
let running: Ticket | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let count = 0;
const waiting = new Map<string, Ticket>();

export function attempt<J extends Job>(job: J): Reply<J> {
  try {
    return { ok: true, result: runJob(job) };
  } catch {
    return { ok: false, error: FAILED };
  }
}

function start(): Worker | null {
  if (worker || broken) return worker;
  try {
    worker = new Worker(new URL("../../lib/text/engine.worker.ts", import.meta.url), { type: "module" });
  } catch {
    broken = true;
    return null;
  }
  worker.onmessage = (event: MessageEvent<{ id: number; result?: JobResult; error?: string }>) => {
    const { id, result, error } = event.data;
    if (running?.id === id) finish(error === undefined ? { ok: true, result: result as JobResult } : { ok: false, error: FAILED });
  };
  // The file of the worker could not be loaded: the page does the work itself.
  worker.onerror = () => {
    worker?.terminate();
    worker = null;
    broken = true;
    const lost = running;
    running = null;
    if (lost) waiting.set(lost.lane, waiting.get(lost.lane) ?? lost);
    next();
  };
  return worker;
}

function finish(reply: Reply): void {
  clearTimeout(timer);
  const ticket = running;
  running = null;
  ticket?.done(reply);
  next();
}

const patience = (job: Job) =>
  (job.tool === "step" && hasPattern([job.step])) || (job.tool === "chain" && hasPattern(job.steps)) || job.tool === "matches" ? PATTERN_PATIENCE : PATIENCE;

function restart(reply: Reply): void {
  worker?.terminate();
  worker = null;
  finish(reply);
}

function next(): void {
  if (running) return;
  const first = waiting.values().next();
  if (first.done) return;
  const ticket = first.value;
  waiting.delete(ticket.lane);
  running = ticket;
  const engine = start();
  if (engine) {
    engine.postMessage({ id: ticket.id, job: ticket.job });
    timer = setTimeout(() => restart({ ok: false, error: TOO_LONG }), patience(ticket.job));
  } else {
    timer = setTimeout(() => finish(attempt(ticket.job)), 0);
  }
}

const forget = () => undefined;

/** Ask for an answer. The function that comes back takes the question away again. */
export function ask<J extends Job>(lane: string, job: J, done: (reply: Reply<J>) => void): () => void {
  count += 1;
  const ticket: Ticket = { id: count, lane, job, done: done as (reply: Reply) => void };
  waiting.set(lane, ticket);
  next();
  return () => {
    if (waiting.get(lane) === ticket) waiting.delete(lane);
    if (running !== ticket) return;
    ticket.done = forget;
    clearTimeout(timer);
    timer = setTimeout(() => restart({ ok: false, error: FAILED }), GRACE);
  };
}

/** The same as a promise, for work that goes through many texts. Once the signal calls the question off, nothing more comes. */
export function answer<J extends Job>(lane: string, job: J, signal?: AbortSignal): Promise<Reply<J>> {
  if (isQuick(job)) return Promise.resolve(attempt(job));
  return new Promise((resolve) => {
    signal?.addEventListener("abort", ask(lane, job, resolve), { once: true });
  });
}
