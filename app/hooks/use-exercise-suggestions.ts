"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { normalizeExerciseLookupKey } from "@/lib/exercise-autofill";
import { workoutDetailGeneration } from "@/app/dashboard/workout-detail-cache";

type ExerciseSuggestionsPayload = {
  suggestions?: string[];
  error?: string;
};

type UseExerciseSuggestionsOptions = {
  debounceMs?: number;
  includeRecent?: boolean;
  account?: string;
};

function toSuggestionList(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter((item) => item !== "");
}

const SHARED_CACHE_TTL = 5 * 60 * 1000;
const SHARED_CACHE_LIMIT = 64;
const sharedCache = new Map<string, { suggestions: string[]; expiresAt: number }>();
const pendingReads = new Map<string, Promise<string[]>>();

function sharedKey(account: string, query: string, generation: number) {
  return JSON.stringify([account, generation, query]);
}

function readShared(key: string) {
  const entry = sharedCache.get(key);
  if (entry && entry.expiresAt > Date.now()) return entry.suggestions;
  if (entry) sharedCache.delete(key);
}

async function requestSuggestions(query: string, account?: string) {
  const params = new URLSearchParams(query ? { query } : { query, recent: "1" });
  const response = await fetch(`/api/workouts/exercise-suggestions?${params}`, {
    cache: "no-store",
    ...(account ? { headers: { "X-Logit-Account": account } } : {}),
  });
  if (!response.ok) throw new Error("Unable to load suggestions.");
  const payload = (await response.json()) as ExerciseSuggestionsPayload;
  return toSuggestionList(payload.suggestions);
}

function loadShared(account: string, query: string, generation: number) {
  const key = sharedKey(account, query, generation);
  const pending = pendingReads.get(key);
  if (pending) return pending;
  const request = requestSuggestions(query, account).then(suggestions => {
    if (workoutDetailGeneration() === generation) {
      sharedCache.set(key, { suggestions, expiresAt: Date.now() + SHARED_CACHE_TTL });
      const oldest = sharedCache.keys().next();
      if (sharedCache.size > SHARED_CACHE_LIMIT && !oldest.done) sharedCache.delete(oldest.value);
    }
    return suggestions;
  }).finally(() => pendingReads.delete(key));
  pendingReads.set(key, request);
  return request;
}

export function useExerciseSuggestions({
  debounceMs = 140,
  includeRecent = false,
  account,
}: UseExerciseSuggestionsOptions = {}) {
  const cacheRef = useRef(new Map<string, string[]>());
  const latestLookupRef = useRef<Record<string, symbol>>({});
  const debounceTimeoutRef = useRef<Record<string, number>>({});
  const [resultsByKey, setResultsByKey] = useState<Record<string, string[]>>(
    {},
  );

  const setResults = useCallback((entityKey: string, results: string[]) => {
    setResultsByKey((current) => {
      if (results.length === 0) {
        if (!(entityKey in current)) {
          return current;
        }

        const next = { ...current };
        delete next[entityKey];
        return next;
      }

      const previous = current[entityKey] ?? [];

      if (
        previous.length === results.length &&
        previous.every((item, index) => item === results[index])
      ) {
        return current;
      }

      return {
        ...current,
        [entityKey]: results,
      };
    });
  }, []);

  const clearPendingLookup = useCallback((entityKey: string) => {
    const pendingTimeout = debounceTimeoutRef.current[entityKey];

    if (pendingTimeout !== undefined) {
      window.clearTimeout(pendingTimeout);
      delete debounceTimeoutRef.current[entityKey];
    }
  }, []);

  const clearResults = useCallback(
    (entityKey: string) => {
      setResults(entityKey, []);
      delete latestLookupRef.current[entityKey];
    },
    [setResults],
  );

  const fetchSuggestions = useCallback(
    async (entityKey: string, query: string) => {
      const lookupKey = normalizeExerciseLookupKey(query);
      if (!lookupKey && !includeRecent) {
        clearResults(entityKey);
        return;
      }

      const attempt = Symbol();
      latestLookupRef.current[entityKey] = attempt;
      const generation = workoutDetailGeneration();
      const cachedSuggestions = account ? readShared(sharedKey(account, lookupKey, generation)) : cacheRef.current.get(lookupKey);

      if (cachedSuggestions) {
        setResults(entityKey, cachedSuggestions);
        return;
      }

      try {
        const suggestions = account
          ? await loadShared(account, lookupKey, generation)
          : await requestSuggestions(lookupKey);
        if (!account) cacheRef.current.set(lookupKey, suggestions);
        if (latestLookupRef.current[entityKey] !== attempt || (account && workoutDetailGeneration() !== generation)) {
          return;
        }

        setResults(entityKey, suggestions);
      } catch {
        if (latestLookupRef.current[entityKey] !== attempt) {
          return;
        }

        setResults(entityKey, []);
      }
    },
    [account, clearResults, includeRecent, setResults],
  );

  const queueLookup = useCallback(
    (entityKey: string, rawValue: string) => {
      clearPendingLookup(entityKey);

      const key = normalizeExerciseLookupKey(rawValue);
      if (!key && !includeRecent) {
        clearResults(entityKey);
        return;
      }

      delete latestLookupRef.current[entityKey];
      const cached = account ? readShared(sharedKey(account, key, workoutDetailGeneration())) : cacheRef.current.get(key);
      if (cached) {
        setResults(entityKey, cached);
        return;
      }
      if (!key && account) {
        void fetchSuggestions(entityKey, rawValue);
        return;
      }
      debounceTimeoutRef.current[entityKey] = window.setTimeout(() => {
        delete debounceTimeoutRef.current[entityKey];
        void fetchSuggestions(entityKey, rawValue);
      }, debounceMs);
    },
    [account, clearPendingLookup, clearResults, debounceMs, fetchSuggestions, includeRecent, setResults],
  );

  const clearAll = useCallback(() => {
    for (const entityKey of Object.keys(debounceTimeoutRef.current)) {
      clearPendingLookup(entityKey);
    }

    latestLookupRef.current = {};
    setResultsByKey({});
  }, [clearPendingLookup]);

  useEffect(() => {
    const pendingTimeouts = debounceTimeoutRef.current;

    return () => {
      for (const timeoutId of Object.values(pendingTimeouts)) {
        window.clearTimeout(timeoutId);
      }
    };
  }, []);

  return {
    resultsByKey,
    clearAll,
    clearPendingLookup,
    clearResults,
    fetchSuggestions,
    queueLookup,
    setResults,
  };
}
