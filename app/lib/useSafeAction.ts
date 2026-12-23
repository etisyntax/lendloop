"use client";

import { useCallback, useRef, useState } from "react";
import { ConvexError } from "convex/values";

// Wraps a backend call so that:
//  1. a second tap while it's running does nothing (no duplicates),
//  2. the button can show a "working" state,
//  3. our server's friendly error messages are shown to the person.
export function useSafeAction<Args extends unknown[], Result>(
  action: (...args: Args) => Promise<Result>
) {
  // A ref changes instantly. State only changes on the next render,
  // so two very fast taps could both slip through if we used state alone.
  const runningRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    async (...args: Args): Promise<Result | undefined> => {
      if (runningRef.current) return undefined; // already running: ignore the tap
      runningRef.current = true;
      setBusy(true);
      setError(null);
      try {
        return await action(...args);
      } catch (err) {
        // ConvexError carries our own message, e.g. "Name is required."
        setError(
          err instanceof ConvexError
            ? String(err.data)
            : "Something went wrong. Please try again."
        );
        return undefined;
      } finally {
        runningRef.current = false;
        setBusy(false);
      }
    },
    [action]
  );

  return { run, busy, error, clearError: () => setError(null) };
}