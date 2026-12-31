"use client";

import { FormEvent, useMemo, useState } from "react";
import { LevelSlider } from "@/components/home/LevelSlider";
import { PRESETS } from "@/lib/presets";
import type { DeviceView, Schedule, ScheduleAction } from "@/lib/types";
import { deviceKey } from "@/lib/types";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

type Props = {
  devices: DeviceView[];
  schedules: Schedule[];
  onChange: (schedules: Schedule[]) => void;
};

export function SchedulesPanel({ devices, schedules, onChange }: Props) {
  const [name, setName] = useState("Evening on");
  const [time, setTime] = useState("20:00");
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [deviceKeys, setDeviceKeys] = useState<string[]>([]);
  const [actionKind, setActionKind] = useState<ScheduleAction["kind"]>("power");
  const [powerOn, setPowerOn] = useState(true);
  const [brightness, setBrightness] = useState(70);
  const [presetId, setPresetId] = useState(PRESETS[0]?.id ?? "warm-white");
  const [color, setColor] = useState("#ffb347");

  const lightDevices = useMemo(
    () => devices.filter((d) => d.kind === "device" || !d.kind),
    [devices],
  );
  const allKeys = useMemo(
    () => lightDevices.map((d) => deviceKey(d)),
    [lightDevices],
  );

  function toggleDay(day: number) {
    setDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort(),
    );
  }

  function toggleDevice(key: string) {
    setDeviceKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }

  function buildAction(): ScheduleAction {
    if (actionKind === "power") return { kind: "power", value: powerOn };
    if (actionKind === "brightness") {
      return { kind: "brightness", value: brightness };
    }
    if (actionKind === "preset") return { kind: "preset", presetId };
    const cleaned = color.replace("#", "");
    const n = Number.parseInt(cleaned, 16);
    return {
      kind: "color",
      value: {
        r: (n >> 16) & 255,
        g: (n >> 8) & 255,
        b: n & 255,
      },
    };
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || days.length === 0 || !time) return;
    const schedule: Schedule = {
      id: crypto.randomUUID(),
      name: name.trim(),
      time,
      days: [...days],
      deviceKeys: deviceKeys.length ? deviceKeys : allKeys,
      action: buildAction(),
      enabled: true,
    };
    onChange([schedule, ...schedules]);
    setName("New schedule");
  }

  function describeAction(action: ScheduleAction): string {
    if (action.kind === "power") return action.value ? "Turn on" : "Turn off";
    if (action.kind === "brightness") return `Brightness ${action.value}%`;
    if (action.kind === "preset") {
      return `Preset ${PRESETS.find((p) => p.id === action.presetId)?.name ?? action.presetId}`;
    }
    return `Color #${[action.value.r, action.value.g, action.value.b]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")}`;
  }

  return (
    <div className="schedules-layout">
      <form
        onSubmit={onSubmit}
        className="liquid-glass liquid-glass-strong rounded-[24px] p-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">New schedule</h2>
            <p className="mt-1 text-sm text-white/65">
              Schedules run in this browser while OpenLights Cloud is open.
            </p>
          </div>
          <button
            type="submit"
            className="h-11 rounded-full bg-white px-5 text-sm font-semibold text-black"
          >
            Add schedule
          </button>
        </div>

        <div className="mt-3 space-y-2">
          <label className="block">
            <span className="mb-1 block text-xs uppercase tracking-[0.14em] text-white/55">
              Name
            </span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="glass-field"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs uppercase tracking-[0.14em] text-white/55">
              Time
            </span>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="glass-field"
            />
          </label>

          <div>
            <div className="mb-1 text-xs uppercase tracking-[0.14em] text-white/55">
              Days
            </div>
            <div className="flex flex-wrap gap-2">
              {DAY_LABELS.map((label, index) => {
                const active = days.includes(index);
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleDay(index)}
                    className="glass-chip"
                    data-active={active}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1 text-xs uppercase tracking-[0.14em] text-white/55">
              Lights
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setDeviceKeys([])}
                className="glass-chip"
                data-active={deviceKeys.length === 0}
              >
                All lights
              </button>
              {lightDevices.map((device) => {
                const key = deviceKey(device);
                const active = deviceKeys.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleDevice(key)}
                    className="glass-chip"
                    data-active={active}
                  >
                    {device.deviceName || device.sku}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1 text-xs uppercase tracking-[0.14em] text-white/55">
              Action
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["power", "Power"],
                  ["brightness", "Brightness"],
                  ["color", "Color"],
                  ["preset", "Preset"],
                ] as const
              ).map(([kind, label]) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setActionKind(kind)}
                  className="glass-chip"
                  data-active={actionKind === kind}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="mt-2">
              {actionKind === "power" ? (
                <button
                  type="button"
                  onClick={() => setPowerOn((v) => !v)}
                  className="glass-chip"
                >
                  {powerOn ? "Turn lights on" : "Turn lights off"}
                </button>
              ) : null}
              {actionKind === "brightness" ? (
                <div className="flex items-center gap-4">
                  <div className="min-w-0 flex-1">
                    <LevelSlider
                      value={brightness}
                      label="Schedule brightness"
                      onChange={setBrightness}
                    />
                  </div>
                  <span className="w-12 tabular-nums text-sm">{brightness}%</span>
                </div>
              ) : null}
              {actionKind === "color" ? (
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-12 w-20 cursor-pointer rounded-lg border border-white/15 bg-transparent"
                />
              ) : null}
              {actionKind === "preset" ? (
                <select
                  value={presetId}
                  onChange={(e) => setPresetId(e.target.value)}
                  className="glass-field"
                >
                  {PRESETS.map((p) => (
                    <option key={p.id} value={p.id} className="text-black">
                      {p.name}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>
          </div>

        </div>
      </form>

      <div className="liquid-glass liquid-glass-strong overflow-y-auto rounded-[24px] p-4 scroll-thin">
        <h2 className="text-xl font-semibold tracking-tight">
          Active schedules
        </h2>
        <div className="mt-4 space-y-3">
          {schedules.length === 0 ? (
            <p className="text-sm text-white/65">
              No schedules yet. Create one to automate your lights.
            </p>
          ) : (
            schedules.map((schedule) => (
              <div
                key={schedule.id}
                className="rounded-2xl border border-white/12 bg-white/8 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium">{schedule.name}</div>
                    <div className="mt-1 text-sm text-white/65">
                      {schedule.time} ·{" "}
                      {schedule.days.map((d) => DAY_LABELS[d]).join(" ")}
                    </div>
                    <div className="mt-1 text-xs text-white/50">
                      {describeAction(schedule.action)} ·{" "}
                      {schedule.deviceKeys.length === allKeys.length ||
                      schedule.deviceKeys.length === 0
                        ? "All lights"
                        : `${schedule.deviceKeys.length} lights`}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onChange(
                          schedules.map((s) =>
                            s.id === schedule.id
                              ? { ...s, enabled: !s.enabled }
                              : s,
                          ),
                        )
                      }
                      className="glass-chip"
                      data-active={schedule.enabled}
                    >
                      {schedule.enabled ? "On" : "Off"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChange(schedules.filter((s) => s.id !== schedule.id))
                      }
                      className="glass-chip"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
