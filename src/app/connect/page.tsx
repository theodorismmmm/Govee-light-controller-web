"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { disconnectAllBle, pairBleDevice } from "@/lib/ble/client";
import {
  BLUEFY_APP_STORE_URL,
  detectBleSupport,
  type BleSupport,
} from "@/lib/ble/support";
import { PROVIDERS, type ProviderId } from "@/lib/providers/types";
import { AuthControls } from "@/components/auth/AuthControls";
import { HomeBackground } from "@/components/home/HomeBackground";
import { BRAND } from "@/lib/brand";
import { DEFAULT_HOME_PREFS } from "@/lib/home";
import {
  STORAGE_EVENT,
  connectedProviders,
  enableDemoMode,
  getApiKey,
  getBleDevices,
  getHomePrefs,
  hasAnyConnection,
  setApiKey,
  upsertBleDevice,
} from "@/lib/storage";

async function verifyProvider(
  id: Exclude<ProviderId, "ble">,
  credential: string,
) {
  if (id === "govee") {
    const res = await fetch("/api/govee/devices", {
      headers: { "x-govee-api-key": credential },
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) throw new Error(json.error || "Could not verify Govee key");
    return;
  }
  if (id === "lifx") {
    const res = await fetch("/api/lifx/devices", {
      headers: { "x-lifx-token": credential },
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) throw new Error(json.error || "Could not verify LIFX token");
    return;
  }
  throw new Error("Unsupported provider");
}

function subscribeStorage(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(STORAGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(STORAGE_EVENT, onStoreChange);
  };
}

function getProvidersSnapshot() {
  return connectedProviders().join(",");
}

function getSessionSnapshot() {
  return hasAnyConnection();
}

const BLE_SUPPORT_SSR: BleSupport = {
  status: "unsupported",
  label: "Checking Bluetooth…",
  detail: "Bluetooth support is checked in the browser.",
};

let bleSupportCache: BleSupport | null = null;
let bleSupportCacheKey = "";

function getBleSupportSnapshot(): BleSupport {
  const next = detectBleSupport();
  const key = `${next.status}|${next.label}|${next.detail}`;
  if (bleSupportCache && bleSupportCacheKey === key) return bleSupportCache;
  bleSupportCache = next;
  bleSupportCacheKey = key;
  return next;
}

function subscribeBleSupport(onStoreChange: () => void) {
  window.addEventListener("online", onStoreChange);
  return () => window.removeEventListener("online", onStoreChange);
}

export default function ConnectPage() {
  const router = useRouter();
  const [provider, setProvider] = useState<ProviderId>("govee");
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const adding = useSyncExternalStore(
    subscribeStorage,
    () => new URLSearchParams(window.location.search).get("add") === "1",
    () => false,
  );

  const hasSession = useSyncExternalStore(
    subscribeStorage,
    getSessionSnapshot,
    () => false,
  );
  const providersCsv = useSyncExternalStore(
    subscribeStorage,
    getProvidersSnapshot,
    () => "",
  );
  const bleSupport = useSyncExternalStore(
    subscribeBleSupport,
    getBleSupportSnapshot,
    () => BLE_SUPPORT_SSR,
  );
  const linked = useMemo(
    () => (providersCsv ? (providersCsv.split(",") as ProviderId[]) : []),
    [providersCsv],
  );
  const bleCount = useSyncExternalStore(
    subscribeStorage,
    () => getBleDevices().length,
    () => 0,
  );
  const prefsJson = useSyncExternalStore(
    subscribeStorage,
    () => JSON.stringify(getHomePrefs()),
    () => JSON.stringify(DEFAULT_HOME_PREFS),
  );
  const prefs = JSON.parse(prefsJson) as ReturnType<typeof getHomePrefs>;

  useEffect(() => {
    if (hasSession && !adding) {
      router.replace("/dashboard");
    }
  }, [hasSession, adding, router]);

  const active = PROVIDERS.find((p) => p.id === provider) ?? PROVIDERS[0];
  const isBle = active.auth === "bluetooth";

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (isBle) {
      if (bleSupport.status !== "ready") {
        setError(bleSupport.detail);
        return;
      }
      setLoading(true);
      try {
        const record = await pairBleDevice();
        upsertBleDevice(record);
        router.push("/dashboard");
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Bluetooth pairing failed";
        if (/cancel/i.test(message)) {
          setError("Pairing cancelled.");
        } else {
          setError(message);
        }
      } finally {
        setLoading(false);
      }
      return;
    }

    const trimmed = key.trim();
    if (trimmed.length < 8) {
      setError(`Enter a valid ${active.credentialLabel.toLowerCase()}.`);
      return;
    }

    setLoading(true);
    try {
      await verifyProvider(provider as Exclude<ProviderId, "ble">, trimmed);
      setApiKey(provider as Exclude<ProviderId, "ble">, trimmed);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connection failed");
    } finally {
      setLoading(false);
    }
  }

  function onDemo() {
    disconnectAllBle();
    enableDemoMode();
    router.push("/dashboard");
  }

  return (
    <div className="home-shell page-fit">
      <HomeBackground
        backgroundId={prefs.backgroundId}
        customBackground={prefs.customBackground}
      />

      <div className="relative z-10 mx-auto flex h-full w-full max-w-lg flex-col justify-center px-4 py-3">
        <div className="liquid-glass liquid-glass-strong max-h-full overflow-y-auto rounded-[28px] p-5 scroll-thin sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <Link
              href={hasSession ? "/dashboard" : "/"}
              className="text-sm text-white/60 transition hover:text-white"
            >
              {hasSession ? "Back to home" : `Back to ${BRAND.name}`}
            </Link>
            <AuthControls />
          </div>

          <h1 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">
            {adding ? "Add provider" : "Connect lights"}
          </h1>
          <p className="mt-2 text-sm text-white/70">
            Link a cloud API or pair nearby lights over Bluetooth. Credentials and
            BLE pairings stay in this browser.
          </p>

          <div
            role="tablist"
            aria-label="Light provider"
            className="mt-5 grid grid-cols-3 gap-2"
          >
            {PROVIDERS.map((item) => {
              const selected = provider === item.id;
              const already =
                linked.includes(item.id) ||
                (item.id === "ble"
                  ? bleCount > 0
                  : Boolean(getApiKey(item.id)));
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    setProvider(item.id);
                    setKey("");
                    setError(null);
                  }}
                  className="glass-chip h-auto flex-col items-start px-3 py-3 text-left"
                  data-active={selected}
                >
                  <span className="block text-sm font-semibold">{item.name}</span>
                  <span
                    className={`mt-1 block text-[11px] ${
                      selected ? "text-black/60" : "text-white/50"
                    }`}
                  >
                    {already
                      ? item.id === "ble"
                        ? `${bleCount} paired`
                        : "Already linked"
                      : item.shortName}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="mt-5 text-sm leading-relaxed text-white/70">
            {active.description}
          </p>

          {isBle ? (
            <div className="mt-6 rounded-2xl border border-white/12 bg-white/8 px-4 py-4">
              <div className="text-xs uppercase tracking-[0.14em] text-white/55">
                Browser check
              </div>
              <p className="mt-2 text-sm font-medium text-white">
                {bleSupport.label}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-white/70">
                {bleSupport.detail}
              </p>
              {bleSupport.status === "needs-bluefy" ? (
                <a
                  href={BLUEFY_APP_STORE_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="glass-chip mt-4"
                >
                  Get Bluefy
                </a>
              ) : null}
            </div>
          ) : null}

          <form onSubmit={onSubmit} className="mt-5 space-y-4">
            {!isBle ? (
              <label className="block">
                <span className="mb-2 block text-xs uppercase tracking-[0.14em] text-white/55">
                  {active.credentialLabel}
                </span>
                <input
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  placeholder={active.credentialHint}
                  className="glass-field h-12"
                />
              </label>
            ) : null}

            {error ? (
              <p className="text-sm text-white/80" role="alert">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={
                loading || (isBle && bleSupport.status !== "ready")
              }
              className="flex h-12 w-full items-center justify-center rounded-full bg-white text-base font-semibold text-black disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading
                ? isBle
                  ? "Pairing…"
                  : "Verifying…"
                : isBle
                  ? bleCount > 0
                    ? "Pair another light"
                    : "Pair nearby light"
                  : `Continue with ${active.name}`}
            </button>
          </form>

          <div className="mt-5 border-t border-white/12 pt-4">
            <p className="text-sm text-white/65">{active.docsHint}</p>
            <button
              type="button"
              onClick={onDemo}
              className="mt-5 text-sm font-medium text-white underline-offset-4 hover:underline"
            >
              Explore with sample lights
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
