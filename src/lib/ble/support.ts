export type BleSupport =
  | { status: "ready"; label: string; detail: string }
  | { status: "needs-bluefy"; label: string; detail: string }
  | { status: "unsupported"; label: string; detail: string }
  | { status: "insecure"; label: string; detail: string };

export const BLUEFY_APP_STORE_URL =
  "https://apps.apple.com/us/app/bluefy-web-ble-browser/id1492822055";

export function isLikelyIos(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  // iPadOS 13+ can report as Mac; touch points distinguish it.
  return (
    /Macintosh/i.test(ua) &&
    typeof navigator.maxTouchPoints === "number" &&
    navigator.maxTouchPoints > 1
  );
}

/** iOS Web Bluetooth means Bluefy / WebBLE — prefer an open device chooser. */
export function prefersOpenBleChooser(): boolean {
  return hasWebBluetooth() && isLikelyIos();
}

export function hasWebBluetooth(): boolean {
  return typeof navigator !== "undefined" && Boolean(navigator.bluetooth);
}

export function isSecureBluetoothContext(): boolean {
  if (typeof window === "undefined") return false;
  return window.isSecureContext;
}

export function detectBleSupport(): BleSupport {
  if (typeof window === "undefined") {
    return {
      status: "unsupported",
      label: "Checking Bluetooth…",
      detail: "Bluetooth support is checked in the browser.",
    };
  }

  if (!isSecureBluetoothContext()) {
    return {
      status: "insecure",
      label: "HTTPS required",
      detail:
        "Web Bluetooth only works on HTTPS (or localhost). Open OpenLights Cloud over a secure URL.",
    };
  }

  if (hasWebBluetooth()) {
    const ios = isLikelyIos();
    return {
      status: "ready",
      label: ios ? "Bluefy ready" : "Web Bluetooth ready",
      detail: ios
        ? "This Bluefy session can pair nearby Govee lights over BLE."
        : "This browser can pair nearby Govee lights over Bluetooth Low Energy.",
    };
  }

  if (isLikelyIos()) {
    return {
      status: "needs-bluefy",
      label: "Use Bluefy on iPhone / iPad",
      detail:
        "Safari and other iOS browsers block Web Bluetooth. Open this site in Bluefy to connect lights over BLE.",
    };
  }

  return {
    status: "unsupported",
    label: "Bluetooth not available",
    detail:
      "Use Chrome, Edge, or Opera on desktop/Android — or Bluefy on iOS — to connect lights over BLE.",
  };
}
