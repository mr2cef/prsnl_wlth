/**
 * What the "Install app" entry can do in this browser:
 * - `installed`: already running as an installed app, nothing to offer.
 * - `prompt`: the browser offers its own install dialog (Chrome, Edge, Android).
 * - `ios`: Safari on iPhone/iPad has no dialog; we show how to add it by hand.
 * - `unavailable`: no way to install from here (e.g. Firefox desktop).
 */
export type InstallState = "installed" | "prompt" | "ios" | "unavailable";

export function installState({
  standalone,
  hasPrompt,
  ios,
}: {
  standalone: boolean;
  hasPrompt: boolean;
  ios: boolean;
}): InstallState {
  if (standalone) return "installed";
  if (hasPrompt) return "prompt";
  if (ios) return "ios";
  return "unavailable";
}

/** iPadOS reports itself as a Mac, so a touch screen on "MacIntel" counts as iOS. */
export function isIosDevice(userAgent: string, platform: string, maxTouchPoints: number): boolean {
  return /iphone|ipad|ipod/i.test(userAgent) || (platform === "MacIntel" && maxTouchPoints > 1);
}
