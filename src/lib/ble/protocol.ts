/** Govee BLE control frames used by many H6xxx lights. */

export const GOVEE_SERVICE_UUID = "00010203-0405-0607-0809-0a0b0c0d1910";
export const GOVEE_WRITE_CHAR_UUID = "00010203-0405-0607-0809-0a0b0c0d2b11";
export const GOVEE_NOTIFY_CHAR_UUID = "00010203-0405-0607-0809-0a0b0c0d2b10";

export const GOVEE_NAME_PREFIXES = [
  "GBK_",
  "Govee",
  "GOVEE",
  "GVH",
  "GVR",
  "ihoment_",
  "IHOMENT_",
  "Minger_",
  "MINGER_",
] as const;

const CMD_POWER = 0x01;
const CMD_BRIGHTNESS = 0x04;
const CMD_COLOR = 0x05;
const MODE_MANUAL = 0x02;

export function buildFrame(command: number, payload: number[]): Uint8Array {
  if (payload.length > 17) {
    throw new Error("BLE payload too long");
  }
  const frame = new Uint8Array(20);
  frame[0] = 0x33;
  frame[1] = command & 0xff;
  for (let i = 0; i < payload.length; i += 1) {
    frame[2 + i] = payload[i]! & 0xff;
  }
  let checksum = 0;
  for (let i = 0; i < 19; i += 1) {
    checksum ^= frame[i]!;
  }
  frame[19] = checksum & 0xff;
  return frame;
}

export function powerFrame(on: boolean): Uint8Array {
  return buildFrame(CMD_POWER, [on ? 0x01 : 0x00]);
}

export function brightnessFrame(percent: number): Uint8Array {
  const value = Math.max(0, Math.min(255, Math.round((percent / 100) * 255)));
  return buildFrame(CMD_BRIGHTNESS, [value]);
}

export function colorFrame(r: number, g: number, b: number): Uint8Array {
  return buildFrame(CMD_COLOR, [
    MODE_MANUAL,
    Math.max(0, Math.min(255, Math.round(r))),
    Math.max(0, Math.min(255, Math.round(g))),
    Math.max(0, Math.min(255, Math.round(b))),
  ]);
}

/** Approximate white / Kelvin as RGB on the BLE color channel. */
export function whiteColorFrame(r: number, g: number, b: number): Uint8Array {
  return buildFrame(CMD_COLOR, [
    MODE_MANUAL,
    0xff,
    0xff,
    0xff,
    0x01,
    Math.max(0, Math.min(255, Math.round(r))),
    Math.max(0, Math.min(255, Math.round(g))),
    Math.max(0, Math.min(255, Math.round(b))),
  ]);
}

export function skuFromAdvertisedName(name: string | undefined | null): string {
  if (!name) return "BLE";
  const trimmed = name.trim();
  const upper = trimmed.toUpperCase();

  const underscored = trimmed.split("_");
  if (underscored.length >= 2 && underscored[1]) {
    return underscored[1]!.toUpperCase();
  }

  if (upper.startsWith("GV") && trimmed.length >= 11) {
    const sku = trimmed.slice(2, 7);
    if (sku.length === 5) return sku.toUpperCase();
  }

  return trimmed.slice(0, 12) || "BLE";
}

export function friendlyNameFromAdvertised(name: string | undefined | null): string {
  if (!name?.trim()) return "BLE light";
  const sku = skuFromAdvertisedName(name);
  if (sku !== "BLE" && sku !== name.trim().toUpperCase()) {
    return `Govee ${sku}`;
  }
  return name.trim();
}
