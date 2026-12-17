"use client";
import { useEffect, useRef, useState } from "react";
import { load, LoadError } from "@/lib/load";

/**
 * Loads a path and refreshes it while the tab is visible. A failed refresh keeps what is
 * already on screen. `parse` must be a stable function.
 */
export function useLive<T>(path: string | null, parse: (json: unknown) => T, every: number, initial: T | null = null) {
  const [state, setState] = useState<{ path: string | null; data: T | null; failed: number | null }>({
    path,
    data: initial,
    failed: null,
  });
  const [attempt, setAttempt] = useState(0);
  const had = useRef(initial !== null);

  useEffect(() => {
    if (!path) return;
    const stop = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let last = 0;
    let busy = false;
    const run = async () => {
      if (busy) return;
      busy = true;
      last = Date.now();
      let wait = every;
      try {
        const data = parse(await load(path, stop.signal));
        if (!stop.signal.aborted) setState({ path, data, failed: null });
      } catch (e) {
        if (stop.signal.aborted) return;
        wait = 15_000;
        const failed = e instanceof LoadError ? e.status : 0;
        setState((s) => ({ path, data: s.path === path ? s.data : null, failed }));
      } finally {
        busy = false;
      }
      if (!stop.signal.aborted && !document.hidden) timer = setTimeout(run, wait);
    };
    const wake = () => {
      clearTimeout(timer);
      if (!document.hidden) timer = setTimeout(run, Math.max(0, last + every - Date.now()));
    };
    if (had.current) {
      had.current = false; // the server already sent the first answer
      last = Date.now();
      timer = setTimeout(run, every);
    } else void run();
    document.addEventListener("visibilitychange", wake);
    return () => {
      stop.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [path, parse, every, attempt]);

  const current = state.path === path;
  return {
    data: current ? state.data : null,
    failed: current ? state.failed : null,
    retry: () => setAttempt((n) => n + 1),
  };
}

/** Ticks so ages stay right. Starts from the server's clock to match its HTML. */
export function useNow(start: number) {
  const [now, setNow] = useState(start);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}
