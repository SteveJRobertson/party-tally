"use client";

import { useEffect, useState } from "react";

/** Chrome's install event. It isn't in TypeScript's built-in types. */
interface InstallEvent extends Event {
  prompt: () => Promise<unknown>;
}

function isInstalled() {
  return (
    matchMedia("(display-mode: standalone)").matches ||
    (navigator as { standalone?: boolean }).standalone === true
  );
}

function isAppleTouchDevice() {
  // iPads report themselves as Macs, but Macs have no touch screen.
  return /iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

/** Offers a button where the browser can install the app, and instructions on iPhone and iPad. */
export function InstallApp() {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [showSteps, setShowSteps] = useState(false);

  useEffect(() => {
    if (isInstalled()) return;
    setShowSteps(isAppleTouchDevice());
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
    };
    const onInstalled = () => setEvent(null);
    addEventListener("beforeinstallprompt", onPrompt);
    addEventListener("appinstalled", onInstalled);
    return () => {
      removeEventListener("beforeinstallprompt", onPrompt);
      removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (event) {
    return (
      <button
        type="button"
        className="button button-outline install"
        onClick={() => {
          void event.prompt();
          setEvent(null);
        }}
      >
        Install the app
      </button>
    );
  }
  if (showSteps) {
    return (
      <p className="install">
        To install the app, tap your browser’s Share button, then <strong>Add to Home Screen</strong>.
      </p>
    );
  }
  return null;
}
