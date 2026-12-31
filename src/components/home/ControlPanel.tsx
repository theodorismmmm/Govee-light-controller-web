"use client";

import { useState } from "react";
import { ColorControls } from "@/components/dashboard/ColorControls";
import { LightFixture } from "./LightFixture";
import { kelvinToRgb, rgbToHex } from "@/lib/govee-color";
import { detectFixture, fixtureLabel, isGroupDevice } from "@/lib/home";
import { PRESETS } from "@/lib/presets";
import { getProvider } from "@/lib/providers/types";
import type { DeviceView } from "@/lib/types";
import { deviceKey } from "@/lib/types";

type Props = {
  device: DeviceView;
  busy: boolean;
  room: string;
  onClose: () => void;
  onRoomChange: (room: string) => void;
  onPower: (on: boolean) => void;
  onBrightness: (value: number) => void;
  onColor: (color: { r: number; g: number; b: number }) => void;
  onColorTem: (kelvin: number) => void;
  onPreset: (presetId: string) => void;
};

function hasCap(device: DeviceView, instance: string): boolean {
  return (
    !device.capabilities ||
    device.capabilities.some((c) => c.instance === instance)
  );
}

const ROOM_CHOICES = [
  "Living Room",
  "Kitchen",
  "Dining",
  "Bedroom",
  "Office",
  "Studio",
  "Hallway",
  "Bathroom",
  "Outdoor",
  "Home",
];

export function ControlPanel({
  device,
  busy,
  room,
  onClose,
  onRoomChange,
  onPower,
  onBrightness,
  onColor,
  onColorTem,
  onPreset,
}: Props) {
  const [dragBrightness, setDragBrightness] = useState<number | null>(null);
  const [dragTem, setDragTem] = useState<number | null>(null);
  const [wheelReset, setWheelReset] = useState(0);
  const brightness = dragBrightness ?? device.state.brightness;
  const colorTem = dragTem ?? device.state.colorTem ?? 4000;
  const supportsColor = hasCap(device, "colorRgb");
  const supportsTem = hasCap(device, "colorTemperatureK");
  const hex = rgbToHex(
    device.state.color.r,
    device.state.color.g,
    device.state.color.b,
  );
  const fixture = detectFixture(device);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/45 p-0 sm:items-stretch sm:justify-end sm:p-4">
      <button
        type="button"
        className="absolute inset-0"
        aria-label="Close light controls"
        onClick={onClose}
      />
      <aside className="liquid-glass liquid-glass-strong animate-sheet relative z-10 flex h-[100dvh] max-h-[100dvh] w-full max-w-md flex-col overflow-hidden rounded-none sm:h-full sm:max-h-none sm:rounded-[28px]">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-40"
          style={{
            background: device.state.power
              ? `radial-gradient(ellipse 80% 100% at 50% 0%, ${hex}55, transparent 70%)`
              : undefined,
          }}
        />
        <div className="relative flex items-start justify-between gap-3 px-5 pt-5">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.16em] text-white/55">
              {room} · {fixtureLabel(fixture)}
            </p>
            <h2 className="mt-1 truncate text-2xl font-semibold tracking-tight">
              {device.deviceName || device.sku}
            </h2>
            <p className="mt-1 text-sm text-white/60">
              {getProvider(device.provider ?? "govee").name}
              {isGroupDevice(device) ? " · controls linked lights" : ` · ${device.sku}`}
            </p>
          </div>
          <button type="button" className="glass-chip" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="relative min-h-0 flex-1 overflow-y-auto scroll-thin px-5 pb-6">
          <div className="mt-3 flex items-center gap-4">
            <LightFixture device={device} size={120} />
            <div className="flex-1 space-y-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => onPower(!device.state.power)}
                className={`h-12 w-full rounded-full text-sm font-semibold transition disabled:opacity-50 ${
                  device.state.power
                    ? "bg-white text-black"
                    : "border border-white/25 text-white"
                }`}
              >
                {device.state.power ? "Turn off" : "Turn on"}
              </button>
              <label className="block">
                <span className="mb-2 flex items-center justify-between text-xs text-white/60">
                  Brightness
                  <span className="tabular-nums">{brightness}%</span>
                </span>
                <input
                  className="slider"
                  type="range"
                  min={1}
                  max={100}
                  value={brightness}
                  disabled={busy}
                  onChange={(e) => setDragBrightness(Number(e.target.value))}
                  onMouseUp={() => {
                    if (dragBrightness !== null) onBrightness(dragBrightness);
                    setDragBrightness(null);
                  }}
                  onTouchEnd={() => {
                    if (dragBrightness !== null) onBrightness(dragBrightness);
                    setDragBrightness(null);
                  }}
                  onKeyUp={(e) => {
                    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                      onBrightness(Number((e.target as HTMLInputElement).value));
                      setDragBrightness(null);
                    }
                  }}
                />
              </label>
            </div>
          </div>

          <label className="mt-5 block">
            <span className="mb-2 block text-xs uppercase tracking-[0.14em] text-white/55">
              Room
            </span>
            <select
              className="glass-field"
              value={ROOM_CHOICES.includes(room) ? room : "Home"}
              onChange={(e) => onRoomChange(e.target.value)}
            >
              {ROOM_CHOICES.map((choice) => (
                <option key={choice} value={choice} className="text-black">
                  {choice}
                </option>
              ))}
            </select>
          </label>

          {supportsColor ? (
            <div className="mt-6">
              <ColorControls
                color={device.state.color}
                disabled={busy}
                onChange={onColor}
                resetToken={`${deviceKey(device)}-${wheelReset}`}
              />
            </div>
          ) : null}

          {supportsTem ? (
            <div className="mt-6 space-y-4">
              <div className="flex items-center justify-between text-xs text-white/60">
                <span>Warm</span>
                <span className="tabular-nums">{colorTem}K</span>
                <span>Cool</span>
              </div>
              <input
                className="slider"
                type="range"
                min={2000}
                max={9000}
                step={100}
                value={colorTem}
                disabled={busy}
                onChange={(e) => setDragTem(Number(e.target.value))}
                onMouseUp={() => {
                  const value = dragTem ?? colorTem;
                  onColorTem(value);
                  onColor(kelvinToRgb(value));
                  setWheelReset((n) => n + 1);
                  setDragTem(null);
                }}
                onTouchEnd={() => {
                  const value = dragTem ?? colorTem;
                  onColorTem(value);
                  onColor(kelvinToRgb(value));
                  setWheelReset((n) => n + 1);
                  setDragTem(null);
                }}
              />
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: "Candle", k: 2200 },
                  { label: "Warm", k: 3000 },
                  { label: "Day", k: 5000 },
                ].map((item) => (
                  <button
                    key={item.k}
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      onColorTem(item.k);
                      onColor(kelvinToRgb(item.k));
                      setWheelReset((n) => n + 1);
                    }}
                    className="glass-chip"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-6">
            <div className="mb-3 text-xs uppercase tracking-[0.14em] text-white/55">
              Scenes
            </div>
            <div className="grid grid-cols-2 gap-2">
              {PRESETS.map((preset) => {
                const bg = `rgb(${preset.color.r}, ${preset.color.g}, ${preset.color.b})`;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      onPreset(preset.id);
                      setWheelReset((n) => n + 1);
                    }}
                    className="rounded-2xl border border-white/12 bg-white/8 p-3 text-left transition hover:border-white/30 disabled:opacity-50"
                  >
                    <span
                      className="mb-3 block h-2 w-full rounded-full"
                      style={{ background: bg, boxShadow: `0 0 14px ${bg}` }}
                    />
                    <span className="block text-sm font-medium">{preset.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
