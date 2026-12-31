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
import { AssistantPanel } from "@/components/ai/AssistantPanel";
import { AuthControls } from "@/components/auth/AuthControls";
import { AdvancedSettings } from "@/components/home/AdvancedSettings";
import { BackgroundPicker } from "@/components/home/BackgroundPicker";
import { ControlPanel } from "@/components/home/ControlPanel";
import { GroupsPanel } from "@/components/home/GroupsPanel";
import { HomeBackground } from "@/components/home/HomeBackground";
import { LightTile } from "@/components/home/LightTile";
import { SchedulesPanel } from "@/components/dashboard/SchedulesPanel";
import { useLightingAnimator } from "@/hooks/useLightingAnimator";
import { useScheduleRunner } from "@/hooks/useScheduleRunner";
import { buildLightCatalog, resolveTargets } from "@/lib/ai/resolve";
import type { LightingPlan } from "@/lib/ai/types";
import { CUSTOM_BACKGROUND_ID } from "@/lib/backgrounds";
import { BRAND } from "@/lib/brand";
import { kelvinToRgb } from "@/lib/govee-color";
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
  getCustomGroups,
  getGroqApiKey,
  getHomePrefs,
  getSchedules,
  hasAnyConnection,
  isDemoMode,
  patchHomePrefs,
  saveCustomGroups,
  saveSchedules,
} from "@/lib/storage";
import type { CustomGroup, DeviceView, Schedule } from "@/lib/types";

type Tab = "home" | "groups" | "assistant" | "schedules" | "advanced";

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

function getGroupsSnapshot() {
  return JSON.stringify(getCustomGroups());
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
  const groupsJson = useSyncExternalStore(
    subscribeStorage,
    getGroupsSnapshot,
    () => "[]",
  );
  const storedSchedules = useMemo(
    () => JSON.parse(schedulesJson) as Schedule[],
    [schedulesJson],
  );
  const prefs = useMemo(
    () => JSON.parse(prefsJson) as ReturnType<typeof getHomePrefs>,
    [prefsJson],
  );
  const customGroups = useMemo(
    () => JSON.parse(groupsJson) as CustomGroup[],
    [groupsJson],
  );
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

  const physical = useMemo(() => devices.filter(isPhysicalLight), [devices]);
  const litCount = physical.filter((d) => d.state.power).length;

  const rooms = useMemo(
    () => groupDevicesByRoom(physical, prefs.rooms),
    [physical, prefs.rooms],
  );

  const visibleLights = useMemo(() => {
    if (roomFilter === "all") return physical;
    return physical.filter(
      (device) => roomForDeviceInHome(device, devices, prefs.rooms) === roomFilter,
    );
  }, [physical, roomFilter, devices, prefs.rooms]);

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

  const onAnimationFrame = useCallback(
    (
      keys: string[],
      frameFor: (
        device: DeviceView,
        index: number,
      ) => {
        power: boolean;
        brightness: number;
        color: { r: number; g: number; b: number };
        colorTem?: number;
      },
    ) => {
      const keySet = new Set(keys);
      setDevices((prev) =>
        refreshGroupStates(
          prev.map((device) => {
            const index = keys.indexOf(deviceKey(device));
            if (!keySet.has(deviceKey(device)) || index < 0) return device;
            const frame = frameFor(device, index);
            return {
              ...device,
              state: {
                ...device.state,
                power: frame.power,
                brightness: frame.brightness,
                color: frame.color,
                colorTem: frame.colorTem ?? device.state.colorTem,
              },
            };
          }),
          prefs.rooms,
        ),
      );
    },
    [prefs.rooms],
  );

  const animator = useLightingAnimator({
    devices: physical,
    onFrame: onAnimationFrame,
  });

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

  function updateGroups(next: CustomGroup[]) {
    saveCustomGroups(next);
    void refresh();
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
    if (device.kind === "customGroup" || device.kind === "modelGroup") {
      return inferGroupMembers(device, devices, prefs.rooms);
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
    animator.stop();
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
    return physical.filter(
      (device) => roomForDeviceInHome(device, devices, prefs.rooms) === roomFilter,
    );
  }

  async function setAllPower(on: boolean) {
    animator.stop();
    await applyToMany(
      lightsInScope(),
      (target) =>
        setPower(target.sku, target.device, on, target.provider ?? "govee"),
      (d) => ({ ...d, state: { ...d.state, power: on } }),
    );
  }

  async function applyHomePreset(presetId: string) {
    animator.stop();
    const preset = getPreset(presetId);
    if (!preset) return;
    await applyToMany(
      lightsInScope(),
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
    animator.stop();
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
    animator.stop();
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
    animator.stop();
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
    animator.stop();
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

  async function applyLightingPlan(plan: LightingPlan) {
    animator.stop();
    for (const command of plan.commands) {
      const targets = resolveTargets(command.target, devices, prefs.rooms);
      if (targets.length === 0) continue;
      const preset = command.presetId ? getPreset(command.presetId) : undefined;
      await applyToMany(
        targets,
        async (target) => {
          const provider = target.provider ?? "govee";
          if (command.power === false) {
            await setPower(target.sku, target.device, false, provider);
            return;
          }
          if (command.power === true || preset || command.brightness || command.color || command.colorTem) {
            await setPower(target.sku, target.device, true, provider);
          }
          if (preset) {
            await setColor(target.sku, target.device, preset.color, provider);
            await setBrightness(target.sku, target.device, preset.brightness, provider);
            if (preset.colorTem) {
              await setColorTemperature(target.sku, target.device, preset.colorTem, provider);
            }
          }
          if (command.color) {
            await setColor(target.sku, target.device, command.color, provider);
          }
          if (typeof command.brightness === "number") {
            await setBrightness(target.sku, target.device, command.brightness, provider);
          }
          if (typeof command.colorTem === "number") {
            await setColorTemperature(target.sku, target.device, command.colorTem, provider);
            if (!command.color) {
              await setColor(target.sku, target.device, kelvinToRgb(command.colorTem), provider);
            }
          }
        },
        (d) => ({
          ...d,
          state: {
            ...d.state,
            power: command.power ?? (preset || command.brightness || command.color || command.colorTem ? true : d.state.power),
            brightness: preset?.brightness ?? command.brightness ?? d.state.brightness,
            color: preset?.color ?? command.color ?? (command.colorTem ? kelvinToRgb(command.colorTem) : d.state.color),
            colorTem: preset?.colorTem ?? command.colorTem ?? d.state.colorTem,
          },
        }),
      );
    }

    if (plan.animation) {
      const targets = resolveTargets(plan.animation.target, devices, prefs.rooms);
      animator.start(plan.animation, targets);
    }
    setStatus(plan.reply);
  }

  async function runAssistant(prompt: string) {
    await withBusy(async () => {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      const localKey = getGroqApiKey();
      if (localKey) headers["x-groq-api-key"] = localKey;
      const res = await fetch("/api/ai/control", {
        method: "POST",
        headers,
        body: JSON.stringify({
          prompt,
          catalog: buildLightCatalog(devices, prefs.rooms),
        }),
      });
      const json = (await res.json()) as LightingPlan & { error?: string };
      if (!res.ok) throw new Error(json.error || "Assistant failed");
      await applyLightingPlan(json);
    });
  }

  function signOut() {
    animator.stop();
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
      <div className="home-shell page-fit flex items-center justify-center text-white/70">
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

  return (
    <div className="home-shell page-fit">
      <HomeBackground
        backgroundId={prefs.backgroundId}
        customBackground={prefs.customBackground}
      />

      <div className="dashboard-shell relative z-10">
        <header className="liquid-glass dashboard-header">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-white/60">
              <span className="font-medium tracking-tight text-white/80">
                {BRAND.name}
              </span>
              <span aria-hidden>·</span>
              <span className="tabular-nums">{timeLabel}</span>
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
                  className="glass-field h-9 max-w-[220px]"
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
                <div className="truncate text-xl font-semibold tracking-tight">
                  {prefs.homeName}
                </div>
                <div className="truncate text-xs text-white/65">
                  {now ? greetingForHour(now.getHours()) : "Welcome"}
                  {loading
                    ? " · Loading lights…"
                    : ` · ${litCount} of ${physical.length} lights on`}
                  {demo ? " · Sample home" : ""}
                  {animator.active
                    ? ` · ${animator.active.kind}${animator.paused ? " paused" : ""}`
                    : ""}
                </div>
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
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
              {fullscreen ? "Exit" : "Full screen"}
            </button>
            <AuthControls />
          </div>
        </header>

        {(error || status) && (
          <div className="liquid-glass dashboard-banner">
            {error ? error : status}
          </div>
        )}

        <div className="dashboard-main">
          {tab === "home" ? (
            <>
              <div className="chip-row">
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
                <div className="tile-grid mt-3">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div
                      key={i}
                      className="liquid-glass animate-pulse rounded-[20px]"
                    />
                  ))}
                </div>
              ) : visibleLights.length === 0 ? (
                <div className="liquid-glass mt-3 flex flex-1 items-center justify-center rounded-[24px] px-6 text-center text-white/70">
                  No lights in this view.{" "}
                  <Link href="/connect?add=1" className="underline">
                    Add a provider
                  </Link>
                </div>
              ) : (
                <div className="tile-grid mt-3">
                  {visibleLights.map((device) => {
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
              )}
            </>
          ) : null}

          {tab === "groups" ? (
            <GroupsPanel
              devices={devices}
              groups={customGroups}
              selectedKey={selectedKey}
              busy={busy}
              onSelect={setSelectedKey}
              onTogglePower={(device) => void togglePower(device)}
              onBrightness={(device, value) => void handleBrightness(device, value)}
              onSaveGroups={updateGroups}
            />
          ) : null}

          {tab === "assistant" ? (
            <AssistantPanel
              busy={busy}
              status={status}
              animationLabel={
                animator.active
                  ? `${animator.active.kind}${animator.paused ? " paused" : " running"}`
                  : null
              }
              paused={animator.paused}
              onSubmit={runAssistant}
              onPause={animator.pause}
              onResume={animator.resume}
              onStop={animator.stop}
            />
          ) : null}

          {tab === "schedules" ? (
            <SchedulesPanel
              devices={devices}
              schedules={schedules}
              onChange={updateSchedules}
            />
          ) : null}

          {tab === "advanced" ? <AdvancedSettings /> : null}
        </div>
      </div>

      {selected || pickerOpen ? null : (
        <nav className="home-dock liquid-glass">
          {(
            [
              ["home", "Home"],
              ["groups", "Groups"],
              ["assistant", "AI"],
              ["schedules", "Scenes"],
              ["advanced", "Advanced"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className="glass-chip flex-1"
              data-active={tab === id}
              onClick={() => {
                setTab(id);
                if (id !== "home" && id !== "groups") setSelectedKey(null);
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

      {selected && (tab === "home" || tab === "groups") ? (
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
            animator.stop();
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
