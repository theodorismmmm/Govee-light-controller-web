import type { BleDeviceRecord } from "./ble/types";
import { DEFAULT_HOME_PREFS, type HomePrefs } from "./home";
import type { ProviderId } from "./providers/types";
import type { CustomGroup, Schedule } from "./types";

const API_KEYS = "openlights.providerKeys";
const LEGACY_API_KEY = "openlights.goveeApiKey";
const BLE_DEVICES = "openlights.bleDevices";
const DEMO = "openlights.demoMode";
const SCHEDULES = "openlights.schedules";
const HOME_PREFS = "openlights.homePrefs";
const GROQ_API_KEY = "openlights.groqApiKey";
const CUSTOM_GROUPS = "openlights.customGroups";
export const STORAGE_EVENT = "openlights-storage";

type KeyMap = Partial<Record<Exclude<ProviderId, "ble">, string>>;

function notifyStorage(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(STORAGE_EVENT));
}

function readKeyMap(): KeyMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(API_KEYS);
    if (raw) {
      const parsed = JSON.parse(raw) as KeyMap;
      return parsed && typeof parsed === "object" ? parsed : {};
    }
  } catch {
    // fall through to legacy
  }
  const legacy = localStorage.getItem(LEGACY_API_KEY);
  if (legacy) return { govee: legacy };
  return {};
}

function writeKeyMap(map: KeyMap): void {
  localStorage.setItem(API_KEYS, JSON.stringify(map));
  if (map.govee) localStorage.setItem(LEGACY_API_KEY, map.govee);
  else localStorage.removeItem(LEGACY_API_KEY);
  notifyStorage();
}

export function getProviderKeys(): KeyMap {
  return readKeyMap();
}

export function getApiKey(
  provider: Exclude<ProviderId, "ble"> = "govee",
): string | null {
  const map = readKeyMap();
  return map[provider] ?? null;
}

export function setApiKey(
  provider: Exclude<ProviderId, "ble">,
  key: string,
): void {
  const map = readKeyMap();
  map[provider] = key.trim();
  localStorage.removeItem(DEMO);
  writeKeyMap(map);
}

export function removeApiKey(provider: Exclude<ProviderId, "ble">): void {
  const map = readKeyMap();
  delete map[provider];
  writeKeyMap(map);
}

export function clearApiKey(): void {
  localStorage.removeItem(API_KEYS);
  localStorage.removeItem(LEGACY_API_KEY);
  notifyStorage();
}

export function getBleDevices(): BleDeviceRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(BLE_DEVICES);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as BleDeviceRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBleDevices(devices: BleDeviceRecord[]): void {
  localStorage.setItem(BLE_DEVICES, JSON.stringify(devices));
  localStorage.removeItem(DEMO);
  notifyStorage();
}

export function upsertBleDevice(record: BleDeviceRecord): BleDeviceRecord[] {
  const next = getBleDevices().filter((d) => d.id !== record.id);
  next.push(record);
  saveBleDevices(next);
  return next;
}

export function clearBleDevices(): void {
  localStorage.removeItem(BLE_DEVICES);
  notifyStorage();
}

export function hasBleConnection(): boolean {
  return getBleDevices().length > 0;
}

export function connectedProviders(): ProviderId[] {
  const map = readKeyMap();
  const ids: ProviderId[] = (
    Object.keys(map) as Array<Exclude<ProviderId, "ble">>
  ).filter((id) => Boolean(map[id]));
  if (hasBleConnection()) ids.push("ble");
  return ids;
}

export function hasAnyConnection(): boolean {
  return connectedProviders().length > 0 || isDemoMode();
}

export function isDemoMode(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(DEMO) === "1";
}

export function enableDemoMode(): void {
  localStorage.setItem(DEMO, "1");
  localStorage.removeItem(API_KEYS);
  localStorage.removeItem(LEGACY_API_KEY);
  localStorage.removeItem(BLE_DEVICES);
  notifyStorage();
}

export function clearSession(): void {
  localStorage.removeItem(API_KEYS);
  localStorage.removeItem(LEGACY_API_KEY);
  localStorage.removeItem(BLE_DEVICES);
  localStorage.removeItem(DEMO);
  notifyStorage();
}

export function getSchedules(): Schedule[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SCHEDULES);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Schedule[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSchedules(schedules: Schedule[]): void {
  localStorage.setItem(SCHEDULES, JSON.stringify(schedules));
  notifyStorage();
}

export function getHomePrefs(): HomePrefs {
  if (typeof window === "undefined") return DEFAULT_HOME_PREFS;
  try {
    const raw = localStorage.getItem(HOME_PREFS);
    if (!raw) return DEFAULT_HOME_PREFS;
    const parsed = JSON.parse(raw) as Partial<HomePrefs>;
    return {
      backgroundId:
        typeof parsed.backgroundId === "string"
          ? parsed.backgroundId
          : DEFAULT_HOME_PREFS.backgroundId,
      customBackground:
        typeof parsed.customBackground === "string"
          ? parsed.customBackground
          : null,
      homeName:
        typeof parsed.homeName === "string" && parsed.homeName.trim()
          ? parsed.homeName.trim()
          : DEFAULT_HOME_PREFS.homeName,
      rooms:
        parsed.rooms && typeof parsed.rooms === "object" ? parsed.rooms : {},
    };
  } catch {
    return DEFAULT_HOME_PREFS;
  }
}

export function saveHomePrefs(prefs: HomePrefs): void {
  localStorage.setItem(HOME_PREFS, JSON.stringify(prefs));
  notifyStorage();
}

export function patchHomePrefs(patch: Partial<HomePrefs>): HomePrefs {
  const next = { ...getHomePrefs(), ...patch };
  saveHomePrefs(next);
  return next;
}

export function getGroqApiKey(): string | null {
  if (typeof window === "undefined") return null;
  const value = localStorage.getItem(GROQ_API_KEY);
  return value?.trim() ? value.trim() : null;
}

export function setGroqApiKey(key: string): void {
  const trimmed = key.trim();
  if (trimmed) localStorage.setItem(GROQ_API_KEY, trimmed);
  else localStorage.removeItem(GROQ_API_KEY);
  notifyStorage();
}

export function getCustomGroups(): CustomGroup[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CUSTOM_GROUPS);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CustomGroup[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (group) =>
        group &&
        typeof group.id === "string" &&
        typeof group.name === "string" &&
        Array.isArray(group.memberKeys),
    );
  } catch {
    return [];
  }
}

export function saveCustomGroups(groups: CustomGroup[]): void {
  localStorage.setItem(CUSTOM_GROUPS, JSON.stringify(groups));
  notifyStorage();
}
