import { isPhysicalLight, roomForDeviceInHome } from "@/lib/home";
import type { DeviceView } from "@/lib/types";
import { deviceKey } from "@/lib/types";
import type { LightCatalogItem, LightCommandTarget } from "./types";

export function buildLightCatalog(
  devices: DeviceView[],
  rooms: Record<string, string>,
): LightCatalogItem[] {
  return devices.map((device) => ({
    key: deviceKey(device),
    name: device.deviceName || device.sku,
    room: roomForDeviceInHome(device, devices, rooms),
    group: !isPhysicalLight(device),
    power: device.state.power,
    brightness: device.state.brightness,
  }));
}

export function resolveTargets(
  target: LightCommandTarget,
  devices: DeviceView[],
  rooms: Record<string, string>,
): DeviceView[] {
  const physical = devices.filter(isPhysicalLight);
  if (target.scope === "lights" && target.deviceKeys?.length) {
    const keys = new Set(target.deviceKeys);
    const matched = devices.filter((device) => keys.has(deviceKey(device)));
    const expanded = matched.flatMap((device) =>
      isPhysicalLight(device)
        ? [device]
        : physical.filter((light) => device.memberKeys?.includes(deviceKey(light))),
    );
    return uniqueDevices(expanded.length ? expanded : matched);
  }
  if (target.scope === "group" && target.group) {
    const needle = target.group.toLowerCase();
    const group = devices.find(
      (device) =>
        !isPhysicalLight(device) &&
        (device.deviceName.toLowerCase() === needle ||
          deviceKey(device).toLowerCase() === needle ||
          device.device.toLowerCase() === needle),
    );
    if (group?.memberKeys?.length) {
      return physical.filter((light) => group.memberKeys!.includes(deviceKey(light)));
    }
  }
  if (target.scope === "room" && target.room) {
    const needle = target.room.toLowerCase();
    return physical.filter(
      (device) => roomForDeviceInHome(device, devices, rooms).toLowerCase() === needle,
    );
  }
  return physical;
}

function uniqueDevices(devices: DeviceView[]): DeviceView[] {
  const seen = new Set<string>();
  const next: DeviceView[] = [];
  for (const device of devices) {
    const key = deviceKey(device);
    if (seen.has(key)) continue;
    seen.add(key);
    next.push(device);
  }
  return next;
}
