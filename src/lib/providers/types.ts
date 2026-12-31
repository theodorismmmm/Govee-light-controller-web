export type ProviderId = "govee" | "lifx" | "ble";

export type ProviderInfo = {
  id: ProviderId;
  name: string;
  shortName: string;
  description: string;
  credentialLabel: string;
  credentialHint: string;
  docsHint: string;
  /** Cloud API key vs local Web Bluetooth pairing. */
  auth: "credential" | "bluetooth";
};

export const PROVIDERS: ProviderInfo[] = [
  {
    id: "govee",
    name: "Govee",
    shortName: "Govee",
    description: "Open API for Govee lights, strips, and same-model groups.",
    credentialLabel: "Govee API key",
    credentialHint: "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
    docsHint: "Create a key in the Govee developer portal.",
    auth: "credential",
  },
  {
    id: "lifx",
    name: "LIFX",
    shortName: "LIFX",
    description: "Cloud API for LIFX bulbs and multizone lights.",
    credentialLabel: "LIFX access token",
    credentialHint: "Personal access token from cloud.lifx.com",
    docsHint: "Generate a token under LIFX Cloud → Account → Personal access tokens.",
    auth: "credential",
  },
  {
    id: "ble",
    name: "Bluetooth",
    shortName: "BLE",
    description:
      "Pair nearby Govee lights over Web Bluetooth. On iPhone and iPad, open OpenLights Cloud in the Bluefy browser.",
    credentialLabel: "Bluetooth",
    credentialHint: "",
    docsHint:
      "Works in Chrome/Edge/Opera and in Bluefy on iOS. HTTPS is required. No cloud API key.",
    auth: "bluetooth",
  },
];

export function getProvider(id: ProviderId): ProviderInfo {
  return PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[0];
}
