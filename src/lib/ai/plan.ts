import { PRESETS } from "@/lib/presets";
import {
  ANIMATION_KINDS,
  type AnimationKind,
  type LightAnimation,
  type LightCommand,
  type LightCommandTarget,
  type LightingPlan,
} from "./types";

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function parseColor(value: unknown): { r: number; g: number; b: number } | undefined {
  const rec = asRecord(value);
  if (!rec) return undefined;
  const r = Number(rec.r);
  const g = Number(rec.g);
  const b = Number(rec.b);
  if (![r, g, b].every((n) => Number.isFinite(n))) return undefined;
  return {
    r: clamp(Math.round(r), 0, 255),
    g: clamp(Math.round(g), 0, 255),
    b: clamp(Math.round(b), 0, 255),
  };
}

function parseTarget(value: unknown): LightCommandTarget {
  const rec = asRecord(value) ?? {};
  const scopeRaw = typeof rec.scope === "string" ? rec.scope : "all";
  const scope =
    scopeRaw === "room" || scopeRaw === "group" || scopeRaw === "lights"
      ? scopeRaw
      : "all";
  const deviceKeys = Array.isArray(rec.deviceKeys)
    ? rec.deviceKeys.filter((key): key is string => typeof key === "string")
    : undefined;
  return {
    scope,
    room: typeof rec.room === "string" ? rec.room : undefined,
    group: typeof rec.group === "string" ? rec.group : undefined,
    deviceKeys,
  };
}

function parseCommand(value: unknown): LightCommand | null {
  const rec = asRecord(value);
  if (!rec) return null;
  const command: LightCommand = { target: parseTarget(rec.target ?? rec) };
  if (typeof rec.power === "boolean") command.power = rec.power;
  if (typeof rec.brightness === "number") {
    command.brightness = clamp(Math.round(rec.brightness), 1, 100);
  }
  const color = parseColor(rec.color);
  if (color) command.color = color;
  if (typeof rec.colorTem === "number") {
    command.colorTem = clamp(Math.round(rec.colorTem), 2000, 9000);
  }
  if (typeof rec.presetId === "string" && PRESETS.some((p) => p.id === rec.presetId)) {
    command.presetId = rec.presetId;
  }
  if (
    command.power === undefined &&
    command.brightness === undefined &&
    !command.color &&
    command.colorTem === undefined &&
    !command.presetId
  ) {
    return null;
  }
  return command;
}

function parseAnimation(value: unknown): LightAnimation | null {
  const rec = asRecord(value);
  if (!rec) return null;
  const kind = ANIMATION_KINDS.includes(rec.kind as AnimationKind)
    ? (rec.kind as AnimationKind)
    : "none";
  if (kind === "none") return null;
  const durationMs =
    typeof rec.durationMs === "number"
      ? clamp(Math.round(rec.durationMs), 2000, 120000)
      : 12000;
  return {
    kind,
    target: parseTarget(rec.target ?? { scope: "all" }),
    durationMs,
    loop: rec.loop !== false,
  };
}

export function parseLightingPlan(value: unknown): LightingPlan {
  const rec = asRecord(value) ?? {};
  const commands = Array.isArray(rec.commands)
    ? rec.commands.map(parseCommand).filter((item): item is LightCommand => Boolean(item))
    : [];
  return {
    reply:
      typeof rec.reply === "string" && rec.reply.trim()
        ? rec.reply.trim()
        : "Lighting updated.",
    commands,
    animation: parseAnimation(rec.animation),
  };
}

export function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error("The assistant returned an unreadable plan.");
  }
}
