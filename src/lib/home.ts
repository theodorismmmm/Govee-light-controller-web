import type { DeviceView } from "./types";
import { deviceKey } from "./types";

export type FixtureKind =
  | "bulb"
  | "strip"
  | "floorLamp"
  | "tableLamp"
  | "lightBar"
  | "panel"
  | "neon"
  | "outdoor"
  | "ceiling"
  | "group";

export type HomePrefs = {
  backgroundId: string;
  customBackground: string | null;
  homeName: string;
  rooms: Record<string, string>;
};

export const DEFAULT_HOME_PREFS: HomePrefs = {
  backgroundId: "living-evening",
  customBackground: null,
  homeName: "Home",
  rooms: {},
};

const ROOM_HINTS: Array<{ room: string; pattern: RegExp }> = [
  { room: "Living Room", pattern: /\bliving(\s*room)?\b/i },
  { room: "Bedroom", pattern: /\bbed(room)?\b/i },
  { room: "Kitchen", pattern: /\bkitchen\b/i },
  { room: "Hallway", pattern: /\b(hall(way)?|entry|foyer|corridor)\b/i },
  { room: "Bathroom", pattern: /\bbath(room)?\b/i },
  { room: "Dining", pattern: /\bdining\b/i },
  { room: "Office", pattern: /\b(office|study|desk)\b/i },
  { room: "Studio", pattern: /\bstudio\b/i },
  { room: "Garage", pattern: /\bgarage\b/i },
  { room: "Outdoor", pattern: /\b(outdoor|patio|garden|porch|yard)\b/i },
  { room: "Kids", pattern: /\b(kids?|nursery|playroom)\b/i },
];

export function isGroupDevice(device: DeviceView): boolean {
  return (
    device.kind === "sameModeGroup" ||
    device.kind === "baseGroup" ||
    device.kind === "modelGroup" ||
    device.kind === "customGroup"
  );
}

export function isPhysicalLight(device: DeviceView): boolean {
  return device.kind === "device" || !device.kind;
}

export function inferRoomFromName(name: string): string | null {
  for (const hint of ROOM_HINTS) {
    if (hint.pattern.test(name)) return hint.room;
  }
  return null;
}

export function roomForDevice(
  device: DeviceView,
  rooms: Record<string, string>,
): string {
  const assigned = rooms[deviceKey(device)];
  if (assigned?.trim()) return assigned.trim();
  return inferRoomFromName(device.deviceName) ?? "Home";
}

function detectFixtureFromIdentity(device: DeviceView): FixtureKind {
  const sku = device.sku.toUpperCase();
  const name = `${device.deviceName} ${device.sku}`.toLowerCase();

  if (/\b(neon|rope)\b/.test(name) || sku.startsWith("H61A") || sku.startsWith("H61D")) {
    return "neon";
  }
  if (/\b(strip|tape)\b/.test(name) || /^H61[0-9B-F]/.test(sku) || sku.startsWith("H619")) {
    return "strip";
  }
  if (/\b(hex|panel|glide|triangle)\b/.test(name) || sku.startsWith("H606")) {
    return "panel";
  }
  if (/\b(bar|bars|flow plus|lyra)\b/.test(name) || sku.startsWith("H604") || sku === "H6056") {
    return "lightBar";
  }
  if (/\b(floor\s*lamp|torchiere)\b/.test(name) || sku.startsWith("H607") || sku === "H605C") {
    return "floorLamp";
  }
  if (/\b(table\s*lamp|desk\s*lamp|bedside)\b/.test(name) || sku.startsWith("H6052")) {
    return "tableLamp";
  }
  if (/\b(ceiling|flush|downlight)\b/.test(name)) return "ceiling";
  if (/\b(outdoor|flood|pathway|garden)\b/.test(name) || sku.startsWith("H70") || sku.startsWith("H608")) {
    return "outdoor";
  }
  if (/\b(bulb|a19|br30|gu10)\b/.test(name) || sku.startsWith("H600") || sku.startsWith("H601") || /lifx/i.test(sku)) {
    return "bulb";
  }
  if (/\blamp\b/.test(name)) return "floorLamp";
  return "bulb";
}

export function detectFixture(device: DeviceView): FixtureKind {
  const kind = detectFixtureFromIdentity(device);
  if (!isGroupDevice(device)) return kind;

  const name = device.deviceName.toLowerCase();
  const sku = device.sku.toUpperCase();
  const looksLikeBulb =
    /\b(bulb|a19|br30|gu10)\b/.test(name) ||
    sku.startsWith("H600") ||
    sku.startsWith("H601") ||
    /lifx/i.test(sku);
  if (kind === "bulb" && !looksLikeBulb) return "group";
  return kind;
}

export function fixtureLabel(kind: FixtureKind): string {
  switch (kind) {
    case "bulb":
      return "Bulb";
    case "strip":
      return "LED strip";
    case "floorLamp":
      return "Floor lamp";
    case "tableLamp":
      return "Table lamp";
    case "lightBar":
      return "Light bars";
    case "panel":
      return "Light panels";
    case "neon":
      return "Neon rope";
    case "outdoor":
      return "Outdoor light";
    case "ceiling":
      return "Ceiling light";
    case "group":
      return "Group";
  }
}

export function greetingForHour(hour: number): string {
  if (hour < 5) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  if (hour < 21) return "Good evening";
  return "Good night";
}

export function inferGroupMembers(
  group: DeviceView,
  devices: DeviceView[],
  rooms: Record<string, string>,
): DeviceView[] {
  const physical = devices.filter(isPhysicalLight);
  if (
    (group.kind === "modelGroup" || group.kind === "customGroup") &&
    group.memberKeys?.length
  ) {
    return physical.filter((device) =>
      group.memberKeys!.includes(deviceKey(device)),
    );
  }
  if (group.kind === "sameModeGroup" || group.kind === "baseGroup") {
    const room = roomForDevice(group, rooms);
    return physical.filter(
      (device) =>
        (device.provider ?? "govee") === (group.provider ?? "govee") &&
        roomForDevice(device, rooms) === room,
    );
  }
  return [];
}

export function refreshGroupStates(
  devices: DeviceView[],
  rooms: Record<string, string>,
): DeviceView[] {
  return devices.map((device) => {
    if (!isGroupDevice(device)) return device;
    const members = inferGroupMembers(device, devices, rooms);
    if (members.length === 0) return device;
    const lit = members.filter((member) => member.state.power);
    const lead = lit[0] ?? members[0];
    return {
      ...device,
      state: {
        power: lit.length > 0,
        brightness: Math.round(
          members.reduce((sum, member) => sum + member.state.brightness, 0) /
            members.length,
        ),
        color: lead.state.color,
        colorTem: lead.state.colorTem,
        online: members.some((member) => member.state.online),
      },
    };
  });
}

export function roomForDeviceInHome(
  device: DeviceView,
  devices: DeviceView[],
  rooms: Record<string, string>,
): string {
  const assigned = rooms[deviceKey(device)];
  if (assigned?.trim()) return assigned.trim();

  const direct = roomForDevice(device, rooms);
  if (!isGroupDevice(device) || direct !== "Home") return direct;

  const members = inferGroupMembers(device, devices, rooms);
  const memberRooms = [
    ...new Set(members.map((member) => roomForDevice(member, rooms))),
  ];
  if (memberRooms.length === 1) return memberRooms[0];
  return direct;
}

export function groupDevicesByRoom(
  devices: DeviceView[],
  rooms: Record<string, string>,
): Array<{ room: string; devices: DeviceView[] }> {
  const map = new Map<string, DeviceView[]>();
  for (const device of devices) {
    const room = roomForDeviceInHome(device, devices, rooms);
    const list = map.get(room) ?? [];
    list.push(device);
    map.set(room, list);
  }

  const order = [
    "Living Room",
    "Kitchen",
    "Dining",
    "Bedroom",
    "Office",
    "Studio",
    "Hallway",
    "Bathroom",
    "Kids",
    "Garage",
    "Outdoor",
    "Home",
  ];

  return [...map.entries()]
    .sort(([a], [b]) => {
      const ai = order.indexOf(a);
      const bi = order.indexOf(b);
      if (ai === -1 && bi === -1) return a.localeCompare(b);
      if (ai === -1) return 1;
      if (bi === -1) return -1;
      return ai - bi;
    })
    .map(([room, roomDevices]) => ({
      room,
      devices: roomDevices.sort((a, b) => {
        const ag = isGroupDevice(a) ? 1 : 0;
        const bg = isGroupDevice(b) ? 1 : 0;
        if (ag !== bg) return ag - bg;
        return a.deviceName.localeCompare(b.deviceName);
      }),
    }));
}
