import { kelvinToRgb } from "@/lib/govee-color";
import type { DeviceState, DeviceView } from "@/lib/types";
import {
  GOVEE_NAME_PREFIXES,
  GOVEE_SERVICE_UUID,
  GOVEE_WRITE_CHAR_UUID,
  brightnessFrame,
  colorFrame,
  friendlyNameFromAdvertised,
  powerFrame,
  skuFromAdvertisedName,
  whiteColorFrame,
} from "./protocol";
import { hasWebBluetooth, prefersOpenBleChooser } from "./support";
import type { BleDeviceRecord } from "./types";

export type { BleDeviceRecord };

function isUserCancelledPairing(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return /cancel/i.test(err.message);
}

type LiveConnection = {
  device: BluetoothDevice;
  server: BluetoothRemoteGATTServer;
  write: BluetoothRemoteGATTCharacteristic;
  state: DeviceState;
};

const connections = new Map<string, LiveConnection>();
const BLE_EVENT = "openlights-ble";

function notifyBle(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(BLE_EVENT));
}

export function subscribeBle(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  window.addEventListener(BLE_EVENT, onStoreChange);
  return () => window.removeEventListener(BLE_EVENT, onStoreChange);
}

function defaultState(): DeviceState {
  return {
    power: true,
    brightness: 80,
    color: { r: 255, g: 255, b: 255 },
    online: true,
  };
}

function bluetooth(): Bluetooth {
  if (!hasWebBluetooth() || !navigator.bluetooth) {
    throw new Error("Web Bluetooth is not available in this browser");
  }
  return navigator.bluetooth;
}

async function openGatt(
  device: BluetoothDevice,
  preferredState?: DeviceState,
): Promise<LiveConnection> {
  if (!device.gatt) {
    throw new Error("This device does not expose a GATT server");
  }

  const server = device.gatt.connected
    ? device.gatt
    : await device.gatt.connect();
  const service = await server.getPrimaryService(GOVEE_SERVICE_UUID);
  const write = await service.getCharacteristic(GOVEE_WRITE_CHAR_UUID);

  const existing = connections.get(device.id);
  const live: LiveConnection = {
    device,
    server,
    write,
    state: preferredState ?? existing?.state ?? defaultState(),
  };
  live.state = { ...live.state, online: true };
  connections.set(device.id, live);

  device.addEventListener("gattserverdisconnected", () => {
    const current = connections.get(device.id);
    if (!current) return;
    current.state = { ...current.state, online: false };
    notifyBle();
  });

  notifyBle();
  return live;
}

async function ensureConnected(id: string): Promise<LiveConnection> {
  const live = connections.get(id);
  if (live?.server.connected) return live;

  if (live?.device.gatt) {
    return openGatt(live.device, live.state);
  }

  const bt = bluetooth();
  if (typeof bt.getDevices === "function") {
    const permitted = await bt.getDevices();
    const match = permitted.find((d) => d.id === id);
    if (match) {
      return openGatt(match, live?.state);
    }
  }

  throw new Error(
    "BLE light is not connected. Pair it again from Connect (needs a tap).",
  );
}

async function writeFrame(id: string, frame: Uint8Array): Promise<void> {
  const live = await ensureConnected(id);
  const bytes = frame.buffer.slice(
    frame.byteOffset,
    frame.byteOffset + frame.byteLength,
  ) as ArrayBuffer;
  if (typeof live.write.writeValueWithoutResponse === "function") {
    try {
      await live.write.writeValueWithoutResponse(bytes);
      return;
    } catch {
      // Some stacks only accept write-with-response.
    }
  }
  await live.write.writeValue(bytes);
}

function requestOptions(acceptAll: boolean): RequestDeviceOptions {
  if (acceptAll) {
    return {
      acceptAllDevices: true,
      optionalServices: [GOVEE_SERVICE_UUID],
    };
  }
  return {
    filters: [
      { services: [GOVEE_SERVICE_UUID] },
      ...GOVEE_NAME_PREFIXES.map((namePrefix) => ({ namePrefix })),
    ],
    optionalServices: [GOVEE_SERVICE_UUID],
  };
}

export async function pairBleDevice(): Promise<BleDeviceRecord> {
  const bt = bluetooth();

  let device: BluetoothDevice;
  if (prefersOpenBleChooser()) {
    // Bluefy on iOS: name/service filters are flaky; show every nearby device.
    device = await bt.requestDevice(requestOptions(true));
  } else {
    try {
      device = await bt.requestDevice(requestOptions(false));
    } catch (err) {
      if (isUserCancelledPairing(err)) throw err;
      // Fall back when filtered discovery fails (common if the light hides its service UUID).
      device = await bt.requestDevice(requestOptions(true));
    }
  }

  await openGatt(device);

  const record: BleDeviceRecord = {
    id: device.id,
    name: device.name ?? "BLE light",
    sku: skuFromAdvertisedName(device.name),
    deviceName: friendlyNameFromAdvertised(device.name),
  };
  return record;
}

export async function reconnectRemembered(
  records: BleDeviceRecord[],
): Promise<void> {
  if (!hasWebBluetooth()) return;
  const bt = bluetooth();
  if (typeof bt.getDevices !== "function") return;

  const permitted = await bt.getDevices();
  const wanted = new Set(records.map((r) => r.id));
  await Promise.allSettled(
    permitted
      .filter((d) => wanted.has(d.id))
      .map(async (device) => {
        try {
          await openGatt(device);
        } catch {
          // Keep remembered offline until the user re-pairs.
        }
      }),
  );
}

export function listConnectedBleViews(
  records: BleDeviceRecord[],
): DeviceView[] {
  return records.map((record) => {
    const live = connections.get(record.id);
    return {
      provider: "ble",
      sku: record.sku,
      device: record.id,
      deviceName: record.deviceName || record.name,
      type: "devices.types.light",
      kind: "device",
      capabilities: [
        { type: "devices.capabilities.on_off", instance: "powerSwitch" },
        { type: "devices.capabilities.range", instance: "brightness" },
        {
          type: "devices.capabilities.color_setting",
          instance: "colorRgb",
        },
        {
          type: "devices.capabilities.color_setting",
          instance: "colorTemperatureK",
        },
      ],
      state: live
        ? { ...live.state, online: live.server.connected }
        : { ...defaultState(), online: false },
    };
  });
}

export async function bleSetPower(id: string, on: boolean): Promise<void> {
  await writeFrame(id, powerFrame(on));
  const live = connections.get(id);
  if (live) {
    live.state = { ...live.state, power: on, online: true };
    notifyBle();
  }
}

export async function bleSetBrightness(
  id: string,
  percent: number,
): Promise<void> {
  const brightness = Math.max(1, Math.min(100, Math.round(percent)));
  await writeFrame(id, brightnessFrame(brightness));
  const live = connections.get(id);
  if (live) {
    live.state = { ...live.state, brightness, online: true };
    notifyBle();
  }
}

export async function bleSetColor(
  id: string,
  color: { r: number; g: number; b: number },
): Promise<void> {
  await writeFrame(id, colorFrame(color.r, color.g, color.b));
  const live = connections.get(id);
  if (live) {
    live.state = { ...live.state, color, power: true, online: true };
    notifyBle();
  }
}

export async function bleSetColorTemperature(
  id: string,
  kelvin: number,
): Promise<void> {
  const color = kelvinToRgb(kelvin);
  await writeFrame(id, whiteColorFrame(color.r, color.g, color.b));
  const live = connections.get(id);
  if (live) {
    live.state = {
      ...live.state,
      color,
      colorTem: Math.round(kelvin),
      power: true,
      online: true,
    };
    notifyBle();
  }
}

export function disconnectAllBle(): void {
  for (const live of connections.values()) {
    try {
      if (live.server.connected) live.server.disconnect();
    } catch {
      // ignore
    }
  }
  connections.clear();
  notifyBle();
}

export function getLiveBleState(id: string): DeviceState | null {
  const live = connections.get(id);
  if (!live) return null;
  return { ...live.state, online: live.server.connected };
}
