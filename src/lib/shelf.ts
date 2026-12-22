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
const listeners = new Set<() => void>();

function publish(next: Shelf): void {
  shelf = next;
  for (const listener of listeners) listener();
}

/** Steps as an earlier version of the app may have stored them, with everything the present one expects. */
export function soundSteps(stored: readonly Step[]): Step[] {
  return checkSteps(stored, newId)?.map((step, index) => ({ ...step, id: stored[index].id })) ?? [];
}

function read(): Promise<void> {
  reading ??= readKey<Partial<Shelf>>(NAME)
    .then((saved) => {
      ready = true;
      publish({
        favourites: (saved?.favourites ?? []).filter(isToolSlug),
        recent: (saved?.recent ?? []).filter(isToolSlug),
        recipes: (saved?.recipes ?? []).map((recipe) => ({ ...recipe, steps: soundSteps(recipe.steps) })),
      });
    })
    .catch(() => {
      ready = true;
      publish(empty);
    });
  return reading;
}

/** Changes wait until the stored shelf has been read, so none of it is lost. */
export async function changeShelf(change: (now: Shelf) => Shelf): Promise<boolean> {
  await read();
  const next = change(shelf);
  if (next === shelf) return true;
  publish(next);
  try {
    await writeKey(NAME, next);
    return true;
  } catch {
    // A private window keeps nothing. It still works until the tab is closed.
    return false;
  }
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

export function toggleFavourite(slug: ToolSlug): void {
  void changeShelf((now) => ({ ...now, favourites: now.favourites.includes(slug) ? now.favourites.filter((one) => one !== slug) : [...now.favourites, slug] }));
}

export function visited(slug: ToolSlug): void {
  void changeShelf((now) => (now.recent[0] === slug ? now : { ...now, recent: [slug, ...now.recent.filter((one) => one !== slug)].slice(0, 5) }));
}

export async function clearShelf(): Promise<void> {
  await read();
  publish(empty);
  await removeKey(NAME).catch(() => undefined);
}

export const newId = (): string => Math.random().toString(36).slice(2, 10);
