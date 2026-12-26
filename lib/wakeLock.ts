"use client";

import { useEffect } from "react";

/** Stops the device switching its screen off while `active`. Does nothing where unsupported. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let pending = false;
    let stopped = false;

    const acquire = async () => {
      if (pending || (lock && !lock.released) || document.visibilityState !== "visible") return;
      pending = true;
      try {
        lock = await navigator.wakeLock.request("screen");
        if (stopped) void lock.release();
      } catch {
        // Refused, for example in low power mode. The next tap tries again.
      }
      pending = false;
    };

    void acquire();
    // The device drops the lock when the app is hidden, and some browsers only grant it after a tap.
    document.addEventListener("visibilitychange", acquire);
    document.addEventListener("click", acquire);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", acquire);
      document.removeEventListener("click", acquire);
      void lock?.release();
    };
  }, [active]);
}
