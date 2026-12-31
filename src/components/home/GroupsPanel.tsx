"use client";

import { FormEvent, useMemo, useState } from "react";
import { LightTile } from "@/components/home/LightTile";
import { isPhysicalLight } from "@/lib/home";
import type { CustomGroup, DeviceView } from "@/lib/types";
import { deviceKey } from "@/lib/types";

type Props = {
  devices: DeviceView[];
  groups: CustomGroup[];
  selectedKey: string | null;
  busy: boolean;
  onSelect: (key: string) => void;
  onTogglePower: (device: DeviceView) => void;
  onBrightness: (device: DeviceView, value: number) => void;
  onSaveGroups: (groups: CustomGroup[]) => void;
};

export function GroupsPanel({
  devices,
  groups,
  selectedKey,
  busy,
  onSelect,
  onTogglePower,
  onBrightness,
  onSaveGroups,
}: Props) {
  const physical = useMemo(() => devices.filter(isPhysicalLight), [devices]);
  const groupViews = useMemo(
    () =>
      devices.filter(
        (device) =>
          device.kind === "customGroup" ||
          device.kind === "sameModeGroup" ||
          device.kind === "baseGroup" ||
          device.kind === "modelGroup",
      ),
    [devices],
  );
  const [name, setName] = useState("Evening set");
  const [memberKeys, setMemberKeys] = useState<string[]>([]);

  function toggleMember(key: string) {
    setMemberKeys((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  }

  function onCreate(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || memberKeys.length < 2) return;
    onSaveGroups([
      {
        id: crypto.randomUUID(),
        name: trimmed,
        memberKeys,
      },
      ...groups,
    ]);
    setName("New group");
    setMemberKeys([]);
  }

  return (
    <div className="groups-layout">
      <form className="liquid-glass liquid-glass-strong groups-create" onSubmit={onCreate}>
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-white/55">
            Groups
          </p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight">Make a group</h2>
          <p className="mt-1 text-sm text-white/65">
            Combine lights once, then control them together.
          </p>
        </div>
        <label className="mt-3 block">
          <span className="mb-1.5 block text-xs uppercase tracking-[0.14em] text-white/55">
            Name
          </span>
          <input
            className="glass-field"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div className="mt-3 min-h-0 flex-1 overflow-y-auto scroll-thin">
          <div className="flex flex-wrap gap-2">
            {physical.map((device) => {
              const key = deviceKey(device);
              return (
                <button
                  key={key}
                  type="button"
                  className="glass-chip"
                  data-active={memberKeys.includes(key)}
                  onClick={() => toggleMember(key)}
                >
                  {device.deviceName || device.sku}
                </button>
              );
            })}
          </div>
        </div>
        <button
          type="submit"
          className="mt-3 h-10 w-full shrink-0 whitespace-nowrap rounded-full bg-white px-4 text-sm font-semibold text-black disabled:opacity-50"
          disabled={memberKeys.length < 2 || !name.trim()}
        >
          Save group
        </button>
        {groups.length > 0 ? (
          <div className="mt-3 space-y-2">
            {groups.map((group) => (
              <div
                key={group.id}
                className="flex items-center justify-between gap-2 text-sm text-white/80"
              >
                <span className="truncate">{group.name}</span>
                <button
                  type="button"
                  className="glass-chip min-h-8 px-3 text-xs"
                  onClick={() =>
                    onSaveGroups(groups.filter((item) => item.id !== group.id))
                  }
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        ) : null}
      </form>

      <section className="groups-list min-h-0">
        {groupViews.length === 0 ? (
          <div className="liquid-glass flex h-full items-center justify-center rounded-[24px] px-6 text-center text-white/70">
            No groups yet. Select at least two lights to create one.
          </div>
        ) : (
          <div className="groups-tile-grid">
            {groupViews.map((device) => {
              const key = deviceKey(device);
              return (
                <LightTile
                  key={key}
                  device={device}
                  selected={selectedKey === key}
                  busy={busy}
                  onSelect={() => onSelect(key)}
                  onTogglePower={() => onTogglePower(device)}
                  onBrightness={(value) => onBrightness(device, value)}
                />
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
