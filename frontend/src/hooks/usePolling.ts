import { useEffect, useRef } from "react";

/**
 * Runs a task on a fixed interval while the document is visible.
 * The latest callback is always used, so callers do not need to memoize it.
 */
export function usePolling(task: () => void | Promise<void>, intervalMs: number, enabled = true) {
  const taskRef = useRef(task);
  taskRef.current = task;

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let cancelled = false;
    const run = () => {
      if (cancelled || document.visibilityState === "hidden") {
        return;
      }
      Promise.resolve(taskRef.current()).catch(() => {
        // Polling failures are surfaced by the page using the task.
      });
    };

    const timer = window.setInterval(run, intervalMs);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        run();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [enabled, intervalMs]);
}
