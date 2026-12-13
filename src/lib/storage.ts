import type { BleDeviceRecord } from "./ble/types";
import type { ProviderId } from "./providers/types";
import type { Schedule } from "./types";

const API_KEYS = "openlights.providerKeys";
const LEGACY_API_KEY = "openlights.goveeApiKey";
const BLE_DEVICES = "openlights.bleDevices";
const DEMO = "openlights.demoMode";
const SCHEDULES = "openlights.schedules";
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
