"use client";

import { useSyncExternalStore } from "react";
import { useLocale } from "@/use-locale";
import { localizeSample, sampleId, sampleText } from "./samples";

/**
 * The text being worked on lives outside React so it follows the user from one tool page to the
 * next. It is also kept in sessionStorage (this tab only, cleared when the tab closes) so a
 * reload does not lose it; very large texts stay in memory only.
 */
const PERSIST_LIMIT = 500_000;

function createTextStore(key: string) {
  let state = { value: "", sample: "" };
  let loaded = false;
  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();

  const load = () => {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    try {
      const sample = window.sessionStorage.getItem(key + ":sample") ?? "";
      const value = window.sessionStorage.getItem(key) ?? "";
      state = { value, sample: value && sampleText(sample) === value ? sample : "" };
    } catch {
      // Storage can be blocked; the store then simply lives in memory.
    }
  };

  const save = () => {
    try {
      const { value, sample } = state;
      window.sessionStorage.removeItem(key + ":sample");
      if (sample) window.sessionStorage.setItem(key + ":sample", sample);
      if (value.length > 0 && value.length <= PERSIST_LIMIT) window.sessionStorage.setItem(key, value);
      else window.sessionStorage.removeItem(key);
    } catch {
      // Over quota or blocked: nothing to do.
    }
  };

  const get = () => {
    load();
    return state;
  };

  // Only an explicit sample action can opt in to following the interface language.
  const set = (next: string, isSample = false) => {
    loaded = true;
    const sample = isSample ? sampleId(next) : "";
    if (next === state.value && sample === state.sample) return;
    state = { value: next, sample };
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
const empty = { value: "", sample: "" };
const emptyText = () => empty;
type TextState = [string, (next: string, isSample?: boolean) => void];

function useText(store: typeof inputStore): TextState {
  const lang = useLocale();
  const { sample, value } = useSyncExternalStore(store.subscribe, store.get, emptyText);
  return [sample ? localizeSample(value, lang) : value, store.set];
}

/** The shared working text: whatever the user typed, pasted, opened or sent from another tool. */
export function useWorkingText(): TextState {
  return useText(inputStore);
}

/** The second text of the diff tool. */
export function useCompareText(): TextState {
  return useText(compareStore);
}

export const setWorkingText = inputStore.set;
export function getWorkingText() {
  const { sample, value } = inputStore.get();
  return sample ? localizeSample(value) : value;
}
