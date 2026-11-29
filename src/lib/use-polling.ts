"use client";

import { useEffect, useRef } from "react";

/**
 * Calls `fn` now and then every `intervalMs`, but only while the page is visible.
 * A locked phone or a background tab costs no requests; returning to the page
 * refreshes immediately. Each poll is a serverless invocation plus DB queries, so
 * this matters on Vercel.
 */
export function usePolling(fn: () => unknown, intervalMs: number) {
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    const tick = () => void fnRef.current();

    const start = () => {
      if (timer) return;
      tick();
      timer = setInterval(tick, intervalMs);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    const onVisibility = () => (document.visibilityState === "visible" ? start() : stop());

    if (document.visibilityState === "visible") start();
    else tick(); // first load even if opened in a background tab
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [intervalMs]);
}
