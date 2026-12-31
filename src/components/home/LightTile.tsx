"use client";

import { useState } from "react";
import { LightFixture } from "./LightFixture";
import { rgbToHex } from "@/lib/govee-color";
import { detectFixture, fixtureLabel, isGroupDevice } from "@/lib/home";
import { getProvider } from "@/lib/providers/types";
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
  const provider = getProvider(device.provider ?? "govee");
  const group = isGroupDevice(device);

  function commitBrightness(value: number) {
    setDragBrightness(null);
    if (value !== device.state.brightness || !device.state.power) {
      onBrightness(value);
    }
  }

  return (
    <article
      className={`liquid-glass light-tile rounded-[24px] p-3 transition ${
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
              : `${fixtureLabel(fixture)} · ${provider.shortName}`}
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
        className="mt-1 block w-full"
        aria-label={`Open controls for ${device.deviceName}`}
      >
        <LightFixture device={device} size={108} />
        <div className="mt-1 flex items-center justify-between text-xs text-white/70">
          <span>{device.state.online ? (device.state.power ? "On" : "Off") : "Offline"}</span>
          <span className="tabular-nums">{brightness}%</span>
        </div>
      </button>

      <label className="mt-2 block">
        <span className="sr-only">Brightness for {device.deviceName}</span>
        <input
          className="slider"
          type="range"
          min={1}
          max={100}
          value={brightness}
          disabled={busy}
          aria-label={`Brightness for ${device.deviceName}`}
          onChange={(e) => setDragBrightness(Number(e.target.value))}
          onMouseUp={(e) => commitBrightness(Number(e.currentTarget.value))}
          onTouchEnd={(e) => commitBrightness(Number(e.currentTarget.value))}
          onKeyUp={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "Home" || e.key === "End") {
              commitBrightness(Number(e.currentTarget.value));
            }
          }}
        />
      </label>
    </article>
  );
}
