"use client";

import { useSyncExternalStore } from "react";

import { toastError } from "@/lib/api-client";
import { installState, isIosDevice, type InstallState } from "@/lib/install-state";

/** Chrome's install event; not in the DOM typings yet. */
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const STANDALONE_QUERY = "(display-mode: standalone)";

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

// Chrome fires the event once, often before React has mounted, so catch it when
// this module loads instead of in a subscriber.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // keep the mini-infobar away; we offer our own entry
    deferredPrompt = event as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    notify();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const media = window.matchMedia(STANDALONE_QUERY);
  media.addEventListener("change", listener);
  return () => {
    listeners.delete(listener);
    media.removeEventListener("change", listener);
  };
}

function getSnapshot(): InstallState {
  // navigator.standalone is Safari's own flag for a home screen app.
  const standalone =
    window.matchMedia(STANDALONE_QUERY).matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return installState({
    standalone,
    hasPrompt: deferredPrompt !== null,
    ios: isIosDevice(navigator.userAgent, navigator.platform, navigator.maxTouchPoints),
  });
}

const getServerSnapshot = (): InstallState => "unavailable";

/** Whether and how the app can be installed, plus the browser's install dialog. */
export function useInstallApp() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  async function promptInstall() {
    const event = deferredPrompt;
    if (!event) return;
    try {
      await event.prompt();
      await event.userChoice;
    } catch (error) {
      toastError(error, "Could not open the install dialog");
    } finally {
      // A prompt can only be used once; Chrome fires a new event if it may ask again.
      deferredPrompt = null;
      notify();
    }
  }

  return { state, promptInstall };
}
