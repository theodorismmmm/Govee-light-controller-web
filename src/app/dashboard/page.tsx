"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { BackgroundPicker } from "@/components/home/BackgroundPicker";
import { ControlPanel } from "@/components/home/ControlPanel";
import { HomeBackground } from "@/components/home/HomeBackground";
import { LightTile } from "@/components/home/LightTile";
import { SchedulesPanel } from "@/components/dashboard/SchedulesPanel";
import { useScheduleRunner } from "@/hooks/useScheduleRunner";
import { CUSTOM_BACKGROUND_ID } from "@/lib/backgrounds";
import { controlTargets } from "@/lib/groups";
import {
  DEFAULT_HOME_PREFS,
  greetingForHour,
  groupDevicesByRoom,
  inferGroupMembers,
  isGroupDevice,
  isPhysicalLight,
  refreshGroupStates,
  roomForDeviceInHome,
} from "@/lib/home";
import {
  deviceKey,
  fetchDevices,
  setBrightness,
  setColor,
  setColorTemperature,
  setPower,
} from "@/lib/lights-client";
import { getPreset, PRESETS } from "@/lib/presets";
import { PROVIDERS, type ProviderId } from "@/lib/providers/types";
import {
  disconnectAllBle,
  listConnectedBleViews,
  subscribeBle,
} from "@/lib/ble/client";
import {
  clearSession,
  connectedProviders,
  getBleDevices,
  getHomePrefs,
  getSchedules,
  hasAnyConnection,
  isDemoMode,
  patchHomePrefs,
  saveSchedules,
} from "@/lib/storage";
import type { DeviceView, Schedule } from "@/lib/types";

type Tab = "home" | "schedules";

function subscribeStorage(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener("openlights-storage", onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener("openlights-storage", onStoreChange);
  };
}

function getSessionSnapshot() {
  return hasAnyConnection();
}

function getDemoSnapshot() {
  return isDemoMode();
}

function getSchedulesSnapshot() {
  return JSON.stringify(getSchedules());
}

function getProvidersSnapshot() {
  return connectedProviders().join(",");
}

function getHomePrefsSnapshot() {
  return JSON.stringify(getHomePrefs());
}

function getHomePrefsServerSnapshot() {
  return JSON.stringify(DEFAULT_HOME_PREFS);
}

export default function DashboardPage() {
  const router = useRouter();
  const hasSession = useSyncExternalStore(
    subscribeStorage,
    getSessionSnapshot,
    () => false,
  );
  const demo = useSyncExternalStore(
    subscribeStorage,
    getDemoSnapshot,
    () => false,
  );
  const schedulesJson = useSyncExternalStore(
    subscribeStorage,
    getSchedulesSnapshot,
    () => "[]",
  );
  const providersCsv = useSyncExternalStore(
    subscribeStorage,
    getProvidersSnapshot,
    () => "",
  );
  const prefsJson = useSyncExternalStore(
    subscribeStorage,
    getHomePrefsSnapshot,
    getHomePrefsServerSnapshot,
  );
  const storedSchedules = useMemo(
    () => JSON.parse(schedulesJson) as Schedule[],
    [schedulesJson],
  );
  const prefs = useMemo(() => JSON.parse(prefsJson) as ReturnType<typeof getHomePrefs>, [prefsJson]);
  const linkedProviders = useMemo(
    () => (providersCsv ? providersCsv.split(",") : []) as ProviderId[],
    [providersCsv],
  );

  const [tab, setTab] = useState<Tab>("home");
  const [roomFilter, setRoomFilter] = useState<string>("all");
  const [devices, setDevices] = useState<DeviceView[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scheduleOverride, setScheduleOverride] = useState<Schedule[] | null>(
    null,
  );
  const schedules = scheduleOverride ?? storedSchedules;
  const [status, setStatus] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [homeNameDraft, setHomeNameDraft] = useState(prefs.homeName);
  const [fullscreen, setFullscreen] = useState(false);

  const selected = useMemo(
    () => devices.find((d) => deviceKey(d) === selectedKey) ?? null,
    [devices, selectedKey],
  );

  const physical = useMemo(
    () => devices.filter(isPhysicalLight),
    [devices],
  );
  const litCount = physical.filter((d) => d.state.power).length;

  const rooms = useMemo(
    () => groupDevicesByRoom(devices, prefs.rooms),
    [devices, prefs.rooms],
  );

  const visibleRooms = useMemo(() => {
    if (roomFilter === "all") return rooms;
    return rooms.filter((item) => item.room === roomFilter);
  }, [rooms, roomFilter]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = refreshGroupStates(await fetchDevices(), getHomePrefs().rooms);
      setDevices(list);
      setSelectedKey((prev) => {
        if (prev && list.some((d) => deviceKey(d) === prev)) return prev;
        return null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load devices");
    } finally {
      setLoading(false);
    }
  }, []);

  const onScheduleRan = useCallback(() => {
    setStatus("Schedule ran");
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!hasSession) {
      router.replace("/connect");
      return;
    }
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void refresh();
    });
    return () => {
      cancelled = true;
    };
  }, [hasSession, router, refresh]);

  useEffect(() => {
    const tick = () => setNow(new Date());
    queueMicrotask(tick);
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [tab]);

  useEffect(() => {
    return subscribeBle(() => {
      const records = getBleDevices();
      if (records.length === 0) return;
      const bleViews = listConnectedBleViews(records);
      setDevices((prev) =>
        prev.map((d) => {
          if (d.provider !== "ble") return d;
          const next = bleViews.find((b) => b.device === d.device);
          return next ? { ...d, state: next.state } : d;
        }),
      );
    });
  }, []);

  useScheduleRunner(devices, onScheduleRan);

  function updateSchedules(next: Schedule[]) {
    setScheduleOverride(next);
    saveSchedules(next);
  }

  function patchDevices(
    keys: string[],
    patch: (device: DeviceView) => DeviceView,
  ) {
    const keySet = new Set(keys);
    setDevices((prev) =>
      refreshGroupStates(
        prev.map((d) => (keySet.has(deviceKey(d)) ? patch(d) : d)),
        prefs.rooms,
      ),
    );
  }

  function targetsFor(device: DeviceView): DeviceView[] {
    if (device.kind === "sameModeGroup" || device.kind === "baseGroup") {
      return [device];
    }
    return controlTargets(device, devices);
  }

  function uiKeysFor(device: DeviceView): string[] {
    const keys = [deviceKey(device), ...targetsFor(device).map((t) => deviceKey(t))];
    if (isGroupDevice(device)) {
      keys.push(
        ...inferGroupMembers(device, devices, prefs.rooms).map((member) =>
          deviceKey(member),
        ),
      );
    }
    return [...new Set(keys)];
  }

  async function withBusy(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  async function applyToTargets(
    source: DeviceView,
    run: (target: DeviceView) => Promise<void>,
    patch: (device: DeviceView) => DeviceView,
  ) {
    const targets = targetsFor(source);
    const keys = uiKeysFor(source);
    patchDevices(keys, patch);
    await withBusy(async () => {
      const results = await Promise.allSettled(targets.map((t) => run(t)));
      const failed = results.find((r) => r.status === "rejected");
      if (failed && failed.status === "rejected") {
        throw failed.reason instanceof Error
          ? failed.reason
          : new Error("Group control failed");
      }
    });
  }

  async function togglePower(device: DeviceView) {
    const next = !device.state.power;
    await applyToTargets(
      device,
      (target) =>
        setPower(target.sku, target.device, next, target.provider ?? "govee"),
      (d) => ({ ...d, state: { ...d.state, power: next } }),
    );
  }

  async function applyToMany(
    targets: DeviceView[],
    run: (target: DeviceView) => Promise<void>,
    patch: (device: DeviceView) => DeviceView,
  ) {
    const keys = targets.map((t) => deviceKey(t));
    patchDevices(keys, patch);
    await withBusy(async () => {
      const results = await Promise.allSettled(targets.map((t) => run(t)));
      const failed = results.find((r) => r.status === "rejected");
      if (failed && failed.status === "rejected") {
        throw failed.reason instanceof Error
          ? failed.reason
          : new Error("Could not update every light");
      }
    });
  }

  function lightsInScope(): DeviceView[] {
    if (roomFilter === "all") return physical;
    const section = rooms.find((item) => item.room === roomFilter);
    if (!section) return [];
    const keys = new Set<string>();
    const scoped: DeviceView[] = [];
    for (const device of section.devices) {
      const members = isPhysicalLight(device)
        ? [device]
        : inferGroupMembers(device, devices, prefs.rooms);
      for (const member of members) {
        const key = deviceKey(member);
        if (keys.has(key)) continue;
        keys.add(key);
        scoped.push(member);
      }
    }
    return scoped;
  }

  async function setAllPower(on: boolean) {
    const targets = lightsInScope();
    await applyToMany(
      targets,
      (target) =>
        setPower(target.sku, target.device, on, target.provider ?? "govee"),
      (d) => ({ ...d, state: { ...d.state, power: on } }),
    );
  }

  async function applyHomePreset(presetId: string) {
    const preset = getPreset(presetId);
    if (!preset) return;
    const targets = lightsInScope();
    await applyToMany(
      targets,
      async (target) => {
        const provider = target.provider ?? "govee";
        await setPower(target.sku, target.device, true, provider);
        await setColor(target.sku, target.device, preset.color, provider);
        await setBrightness(
          target.sku,
          target.device,
          preset.brightness,
          provider,
        );
        if (preset.colorTem) {
          await setColorTemperature(
            target.sku,
            target.device,
            preset.colorTem,
            provider,
          );
        }
      },
      (d) => ({
        ...d,
        state: {
          ...d.state,
          power: true,
          color: preset.color,
          brightness: preset.brightness,
          colorTem: preset.colorTem ?? d.state.colorTem,
        },
      }),
    );
  }

  async function handleBrightness(device: DeviceView, value: number) {
    await applyToTargets(
      device,
      async (target) => {
        const provider = target.provider ?? "govee";
        if (!target.state.power) {
          await setPower(target.sku, target.device, true, provider);
        }
        await setBrightness(target.sku, target.device, value, provider);
      },
      (d) => ({
        ...d,
        state: { ...d.state, brightness: value, power: true },
      }),
    );
  }

  async function handleColor(color: { r: number; g: number; b: number }) {
    if (!selected) return;
    await applyToTargets(
      selected,
      async (target) => {
        const provider = target.provider ?? "govee";
        if (!target.state.power) {
          await setPower(target.sku, target.device, true, provider);
        }
        await setColor(target.sku, target.device, color, provider);
      },
      (d) => ({
        ...d,
        state: { ...d.state, color, power: true },
      }),
    );
  }

  async function handleColorTem(kelvin: number) {
    if (!selected) return;
    await applyToTargets(
      selected,
      async (target) => {
        const provider = target.provider ?? "govee";
        if (!target.state.power) {
          await setPower(target.sku, target.device, true, provider);
        }
        await setColorTemperature(target.sku, target.device, kelvin, provider);
      },
      (d) => ({
        ...d,
        state: { ...d.state, colorTem: kelvin, power: true },
      }),
    );
  }

  async function handlePreset(presetId: string) {
    if (!selected) return;
    const preset = getPreset(presetId);
    if (!preset) return;
    await applyToTargets(
      selected,
      async (target) => {
        const provider = target.provider ?? "govee";
        await setPower(target.sku, target.device, true, provider);
        await setColor(target.sku, target.device, preset.color, provider);
        await setBrightness(
          target.sku,
          target.device,
          preset.brightness,
          provider,
        );
        if (preset.colorTem) {
          await setColorTemperature(
            target.sku,
            target.device,
            preset.colorTem,
            provider,
          );
        }
      },
      (d) => ({
        ...d,
        state: {
          ...d.state,
          power: true,
          color: preset.color,
          brightness: preset.brightness,
          colorTem: preset.colorTem ?? d.state.colorTem,
        },
      }),
    );
  }

  function signOut() {
    disconnectAllBle();
    clearSession();
    router.push("/");
  }

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setError("Fullscreen is not available in this browser.");
    }
  }

  if (!hasSession) {
    return (
      <div className="home-shell flex min-h-dvh items-center justify-center text-white/70">
        <HomeBackground
          backgroundId={prefs.backgroundId}
          customBackground={prefs.customBackground}
        />
        <p className="relative z-10">Opening your home…</p>
      </div>
    );
  }

  const timeLabel = now
    ? now.toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";
  const dateLabel = now
    ? now.toLocaleDateString([], {
        weekday: "long",
        month: "short",
        day: "numeric",
      })
    : "";

  return (
    <div className="home-shell">
      <HomeBackground
        backgroundId={prefs.backgroundId}
        customBackground={prefs.customBackground}
      />

      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-7xl flex-col px-4 pb-36 pt-4 sm:px-6 sm:pb-40">
        <header className="liquid-glass rounded-[26px] px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm text-white/70">
                <span className="tabular-nums">{timeLabel}</span>
                <span aria-hidden>·</span>
                <span>{dateLabel}</span>
              </div>
              {editingName ? (
                <form
                  className="mt-1 flex items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    patchHomePrefs({ homeName: homeNameDraft.trim() || "Home" });
                    setEditingName(false);
                  }}
                >
                  <input
                    className="glass-field h-10 max-w-[220px]"
                    value={homeNameDraft}
                    onChange={(e) => setHomeNameDraft(e.target.value)}
                    aria-label="Home name"
                  />
                  <button type="submit" className="glass-chip">
                    Save
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  className="mt-0.5 text-left"
                  onClick={() => {
                    setHomeNameDraft(prefs.homeName);
                    setEditingName(true);
                  }}
                >
                  <div className="text-2xl font-semibold tracking-tight">
                    {prefs.homeName}
                  </div>
                  <div className="text-sm text-white/65">
                    {now ? greetingForHour(now.getHours()) : "Welcome"}
                    {loading
                      ? " · Loading lights…"
                      : ` · ${litCount} of ${physical.length} lights on`}
                    {demo ? " · Sample home" : ""}
                  </div>
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="glass-chip" onClick={() => void refresh()}>
                Refresh
              </button>
              <button
                type="button"
                className="glass-chip"
                onClick={() => setPickerOpen(true)}
              >
                Wallpaper
              </button>
              <button type="button" className="glass-chip" onClick={() => void toggleFullscreen()}>
                {fullscreen ? "Exit full screen" : "Full screen"}
              </button>
            </div>
          </div>
        </header>

        {(error || status) && (
          <div className="liquid-glass mt-3 rounded-2xl px-4 py-3 text-sm">
            {error ? error : status}
          </div>
        )}

        {tab === "home" ? (
          <>
            <div className="chip-row mt-4">
              <button
                type="button"
                className="glass-chip"
                data-active={roomFilter === "all"}
                onClick={() => setRoomFilter("all")}
              >
                All rooms
              </button>
              {rooms.map((item) => (
                <button
                  key={item.room}
                  type="button"
                  className="glass-chip"
                  data-active={roomFilter === item.room}
                  onClick={() => setRoomFilter(item.room)}
                >
                  {item.room}
                </button>
              ))}
            </div>

            <div className="chip-row mt-3">
              <button
                type="button"
                className="glass-chip"
                disabled={busy}
                onClick={() => void setAllPower(true)}
              >
                All on
              </button>
              <button
                type="button"
                className="glass-chip"
                disabled={busy}
                onClick={() => void setAllPower(false)}
              >
                All off
              </button>
              {PRESETS.slice(0, 4).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="glass-chip"
                  disabled={busy}
                  onClick={() => void applyHomePreset(preset.id)}
                >
                  {preset.name}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="liquid-glass h-44 animate-pulse rounded-[24px]"
                  />
                ))}
              </div>
            ) : visibleRooms.length === 0 ? (
              <div className="liquid-glass mt-6 rounded-[24px] px-6 py-12 text-center text-white/70">
                No lights in this view.{" "}
                <Link href="/connect?add=1" className="underline">
                  Add a provider
                </Link>
              </div>
            ) : (
              <div className="mt-6 space-y-7">
                {visibleRooms.map((section) => {
                  const lights = section.devices.filter(isPhysicalLight);
                  const groups = section.devices.filter(isGroupDevice);
                  const status =
                    lights.length > 0
                      ? `${lights.filter((d) => d.state.power).length} of ${lights.length} on`
                      : `${groups.filter((d) => d.state.power).length} of ${groups.length} ${
                          groups.length === 1 ? "group" : "groups"
                        } on`;
                  return (
                    <section key={section.room}>
                      <div className="mb-3 flex items-end justify-between gap-3">
                        <div>
                          <h2 className="text-lg font-semibold tracking-tight">
                            {section.room}
                          </h2>
                          <p className="text-sm text-white/60">{status}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
                        {section.devices.map((device) => {
                          const key = deviceKey(device);
                          return (
                            <LightTile
                              key={key}
                              device={device}
                              selected={selectedKey === key}
                              busy={busy}
                              onSelect={() => setSelectedKey(key)}
                              onTogglePower={() => void togglePower(device)}
                              onBrightness={(value) => void handleBrightness(device, value)}
                            />
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <div className="mt-5">
            <SchedulesPanel
              devices={devices}
              schedules={schedules}
              onChange={updateSchedules}
            />
          </div>
        )}
      </div>

      {selected || pickerOpen ? null : (
      <nav className="home-dock liquid-glass">
        {(
          [
            ["home", "Home"],
            ["schedules", "Schedules"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className="glass-chip flex-1"
            data-active={tab === id}
            onClick={() => {
              setTab(id);
              if (id !== "home") setSelectedKey(null);
            }}
          >
            {label}
          </button>
        ))}
        <Link href="/connect?add=1" className="glass-chip flex-1">
          Add
        </Link>
        <button type="button" className="glass-chip flex-1" onClick={signOut}>
          Exit
        </button>
      </nav>
      )}

      {selected && tab === "home" ? (
        <ControlPanel
          device={selected}
          busy={busy}
          room={roomForDeviceInHome(selected, devices, prefs.rooms)}
          onClose={() => setSelectedKey(null)}
          onRoomChange={(room) =>
            patchHomePrefs({
              rooms: { ...prefs.rooms, [deviceKey(selected)]: room },
            })
          }
          onPower={(on) => {
            void applyToTargets(
              selected,
              (target) =>
                setPower(
                  target.sku,
                  target.device,
                  on,
                  target.provider ?? "govee",
                ),
              (d) => ({
                ...d,
                state: { ...d.state, power: on },
              }),
            );
          }}
          onBrightness={(v) => void handleBrightness(selected, v)}
          onColor={(c) => void handleColor(c)}
          onColorTem={(k) => void handleColorTem(k)}
          onPreset={(id) => void handlePreset(id)}
        />
      ) : null}

      {pickerOpen ? (
        <BackgroundPicker
          backgroundId={prefs.backgroundId}
          customBackground={prefs.customBackground}
          onSelect={(id) => patchHomePrefs({ backgroundId: id })}
          onCustom={(dataUrl) =>
            patchHomePrefs({
              backgroundId: CUSTOM_BACKGROUND_ID,
              customBackground: dataUrl,
            })
          }
          onClose={() => setPickerOpen(false)}
        />
      ) : null}

      <p className="sr-only">
        Linked providers:{" "}
        {demo
          ? "sample data"
          : linkedProviders
              .map((id) => PROVIDERS.find((p) => p.id === id)?.name ?? id)
              .join(", ") || "none"}
      </p>
    </div>
  );
}
