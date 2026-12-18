"use client";

import { useSyncExternalStore } from "react";

/**
 * The text being worked on lives outside React so it follows the user from one tool page to the
 * next. It is also kept in sessionStorage (this tab only, cleared when the tab closes) so a
 * reload does not lose it; very large texts stay in memory only.
 */
const PERSIST_LIMIT = 500_000;

function createTextStore(key: string) {
  let value = "";
  let loaded = false;
  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();

  const load = () => {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    try {
      value = window.sessionStorage.getItem(key) ?? "";
    } catch {
      // Storage can be blocked; the store then simply lives in memory.
    }
  };

  const save = () => {
    try {
      if (value.length > 0 && value.length <= PERSIST_LIMIT) window.sessionStorage.setItem(key, value);
      else window.sessionStorage.removeItem(key);
    } catch {
      // Over quota or blocked: nothing to do.
    }
  };

  const get = () => {
    load();
    return value;
  };

  const set = (next: string) => {
    loaded = true;
    if (next === value) return;
    value = next;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 400);
    listeners.forEach((listener) => listener());
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  return { get, set, subscribe };
}

const inputStore = createTextStore("textkit:text");
const compareStore = createTextStore("textkit:compare");
const emptyText = () => "";

/** The shared working text: whatever the user typed, pasted, opened or sent from another tool. */
export function useWorkingText(): [string, (next: string) => void] {
  return [useSyncExternalStore(inputStore.subscribe, inputStore.get, emptyText), inputStore.set];
}

/** The second text of the diff tool. */
export function useCompareText(): [string, (next: string) => void] {
  return [useSyncExternalStore(compareStore.subscribe, compareStore.get, emptyText), compareStore.set];
}

export const setWorkingText = inputStore.set;
export const getWorkingText = inputStore.get;
