"use client";

import { useState } from "react";
import { LightFixture } from "./LightFixture";
import { LevelSlider } from "./LevelSlider";
import { rgbToHex } from "@/lib/govee-color";
import { detectFixture, fixtureLabel, isGroupDevice } from "@/lib/home";
import type { DeviceView } from "@/lib/types";

type Props = {
  device: DeviceView;
  selected: boolean;
  busy?: boolean;
  onSelect: () => void;
  onTogglePower: () => void;
  onBrightness: (value: number) => void;
};

export function LightTile({
  device,
  selected,
  busy = false,
  onSelect,
  onTogglePower,
  onBrightness,
}: Props) {
  const [dragBrightness, setDragBrightness] = useState<number | null>(null);
  const brightness = dragBrightness ?? device.state.brightness;
  const hex = rgbToHex(
    device.state.color.r,
    device.state.color.g,
    device.state.color.b,
  );
  const fixture = detectFixture(device);
  const group = isGroupDevice(device);
  const preview =
    dragBrightness === null
      ? device
      : {
          ...device,
          state: {
            ...device.state,
            brightness: dragBrightness,
            power: true,
          },
        };

  function commitBrightness(value: number) {
    setDragBrightness(null);
    if (value !== device.state.brightness || !device.state.power) {
      onBrightness(value);
    }
  }

  return (
    <article
      className={`liquid-glass light-tile flex flex-col rounded-[24px] p-3 transition ${
        selected ? "ring-2 ring-white/70" : ""
      }`}
      style={{
        boxShadow: device.state.power
          ? `inset 0 1px 0 rgba(255,255,255,0.55), 0 0 28px ${hex}33, 0 18px 50px rgba(0,0,0,0.28)`
          : undefined,
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={onSelect}
          className="min-w-0 flex-1 text-left"
          aria-pressed={selected}
        >
          <div className="line-clamp-2 text-sm font-semibold tracking-tight">
            {device.deviceName || device.sku}
          </div>
          <div className="mt-0.5 truncate text-xs text-white/65">
            {group
              ? `${fixtureLabel(fixture)}${device.memberCount ? ` · ${device.memberCount}` : ""}`
              : fixtureLabel(fixture)}
          </div>
        </button>
        <button
          type="button"
          className="power-orb shrink-0"
          data-on={device.state.power}
          disabled={busy}
          onClick={onTogglePower}
          aria-pressed={device.state.power}
          aria-label={device.state.power ? `Turn off ${device.deviceName}` : `Turn on ${device.deviceName}`}
        >
          <span className="block h-3.5 w-3.5 rounded-full border-2 border-current" />
        </button>
      </div>

      <button
        type="button"
        onClick={onSelect}
        className="light-tile-body mt-1 block w-full"
        aria-label={`Open controls for ${device.deviceName}`}
      >
        <LightFixture device={preview} size={84} />
        <div className="mt-1 flex w-full items-center justify-between text-xs text-white/70">
          <span>
            {device.state.online
              ? preview.state.power
                ? "On"
                : "Off"
              : "Offline"}
          </span>
          <span className="tabular-nums">{brightness}%</span>
        </div>
      </button>

      <div className="mt-auto pt-2">
        <LevelSlider
          value={brightness}
          color={hex}
          disabled={busy}
          label={`Brightness for ${device.deviceName}`}
          compact
          onChange={setDragBrightness}
          onCommit={commitBrightness}
        />
      </div>
    </article>
  );
}
