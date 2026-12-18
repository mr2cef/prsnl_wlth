import { describe, expect, it } from "vitest";

import { installState, isIosDevice } from "../install-state";

describe("installState", () => {
  it("offers nothing once installed, even if a prompt is pending", () => {
    expect(installState({ standalone: true, hasPrompt: true, ios: false })).toBe("installed");
  });

  it("uses the browser dialog when there is one", () => {
    expect(installState({ standalone: false, hasPrompt: true, ios: false })).toBe("prompt");
  });

  it("falls back to instructions on iOS", () => {
    expect(installState({ standalone: false, hasPrompt: false, ios: true })).toBe("ios");
  });

  it("is unavailable without a dialog outside iOS", () => {
    expect(installState({ standalone: false, hasPrompt: false, ios: false })).toBe("unavailable");
  });
});

describe("isIosDevice", () => {
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15";
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15";

  it("detects an iPhone", () => {
    expect(isIosDevice(iphone, "iPhone", 5)).toBe(true);
  });

  it("detects an iPad that reports itself as a Mac", () => {
    expect(isIosDevice(mac, "MacIntel", 5)).toBe(true);
  });

  it("does not treat a desktop Mac as iOS", () => {
    expect(isIosDevice(mac, "MacIntel", 0)).toBe(false);
  });

  it("does not treat Android as iOS", () => {
    expect(isIosDevice("Mozilla/5.0 (Linux; Android 15; Pixel 9)", "Linux armv8l", 5)).toBe(false);
  });
});
