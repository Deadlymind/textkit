"use client";

import { useSyncExternalStore } from "react";
import { readKey, removeKey, writeKey } from "@/kit";
import { checkSteps, type Recipe } from "./text/recipe";
import type { Step } from "./text/steps";
import { isToolSlug, type ToolSlug } from "./tools";

/** What stays on this device besides the text itself: marked tools, the ones used last, and recipes. */
export interface Shelf {
  favourites: readonly ToolSlug[];
  /** Newest first. */
  recent: readonly ToolSlug[];
  recipes: readonly Recipe[];
}

const NAME = "shelf";
const empty: Shelf = { favourites: [], recent: [], recipes: [] };
let shelf = empty;
let ready = false;
let reading: Promise<void> | undefined;
/** The last write failed: what is in this tab is all there is. */
let refused = false;
/** The recipes as this tab last read or wrote them. Anything else in the storage comes from another tab. */
let seen = "[]";
/** How often another tab has changed the recipes. */
let turns = 0;
let channel: BroadcastChannel | undefined;
/** Reading, changing and writing back happen in one go, one after the other. */
let queue: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();

function publish(next: Shelf, foreign = false): void {
  shelf = next;
  if (foreign) turns += 1;
  for (const listener of listeners) listener();
}

function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const done = queue.then(work);
  queue = done.catch(() => undefined);
  return done;
}

/** Steps as an earlier version of the app may have stored them, with everything the present one expects. */
export function soundSteps(stored: readonly Step[]): Step[] {
  return checkSteps(stored, newId)?.map((step, index) => ({ ...step, id: stored[index].id })) ?? [];
}

/** What is stored right now. Recipes that this tab knows already stay the very same objects. */
async function load(): Promise<{ now: Shelf; foreign: boolean }> {
  const saved = await readKey<Partial<Shelf>>(NAME);
  const raw = JSON.stringify(saved?.recipes ?? []);
  const foreign = raw !== seen;
  seen = raw;
  return {
    foreign,
    now: {
      favourites: (saved?.favourites ?? []).filter(isToolSlug),
      recent: (saved?.recent ?? []).filter(isToolSlug),
      recipes: foreign ? (saved?.recipes ?? []).map((recipe) => ({ ...recipe, steps: soundSteps(recipe.steps) })) : shelf.recipes,
    },
  };
}

function read(): Promise<void> {
  reading ??= load()
    .then(({ now }) => {
      ready = true;
      publish(now);
    })
    .catch(() => {
      ready = true;
      publish(empty);
    });
  if (!channel && typeof BroadcastChannel === "function") {
    channel = new BroadcastChannel("textkit-shelf");
    channel.onmessage = () =>
      void inTurn(async () => {
        const { now, foreign } = await load();
        publish(now, foreign);
      }).catch(() => undefined);
  }
  return reading;
}

/**
 * Changes start from what is stored, not from what this tab remembers: a recipe that was saved in
 * another tab in the meantime stays. False when this browser keeps nothing.
 */
export function changeShelf(change: (now: Shelf) => Shelf): Promise<boolean> {
  return inTurn(async () => {
    await read();
    const { now, foreign } = refused ? { now: shelf, foreign: false } : await load().catch(() => ({ now: shelf, foreign: false }));
    const next = change(now);
    publish(next, foreign);
    if (next === now) return true;
    try {
      await writeKey(NAME, next);
      seen = JSON.stringify(next.recipes);
      refused = false;
      channel?.postMessage("changed");
      return true;
    } catch {
      // A private window keeps nothing. It still works until the tab is closed.
      refused = true;
      return false;
    }
  });
}

function listen(listener: () => void): () => void {
  listeners.add(listener);
  void read();
  return () => {
    listeners.delete(listener);
  };
}

export const useShelf = (): Shelf =>
  useSyncExternalStore(
    listen,
    () => shelf,
    () => empty,
  );

/** True once it is known what an earlier visit has left here. */
export const useShelfReady = (): boolean =>
  useSyncExternalStore(
    listen,
    () => ready,
    () => false,
  );

/** Goes up by one whenever another tab has changed the recipes. */
export const useForeignTurns = (): number =>
  useSyncExternalStore(
    listen,
    () => turns,
    () => 0,
  );

export function toggleFavourite(slug: ToolSlug): void {
  void changeShelf((now) => ({ ...now, favourites: now.favourites.includes(slug) ? now.favourites.filter((one) => one !== slug) : [...now.favourites, slug] }));
}

export function visited(slug: ToolSlug): void {
  void changeShelf((now) => (now.recent[0] === slug ? now : { ...now, recent: [slug, ...now.recent.filter((one) => one !== slug)].slice(0, 5) }));
}

export function clearShelf(): Promise<void> {
  return inTurn(async () => {
    await read();
    publish(empty, true);
    seen = "[]";
    await removeKey(NAME).catch(() => undefined);
    channel?.postMessage("changed");
  });
}

export const newId = (): string => Math.random().toString(36).slice(2, 10);
