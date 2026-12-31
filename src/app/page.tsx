"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { HomeBackground } from "@/components/home/HomeBackground";
import { DEFAULT_HOME_PREFS } from "@/lib/home";
import { enableDemoMode, getHomePrefs } from "@/lib/storage";

function subscribeStorage(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener("openlights-storage", onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener("openlights-storage", onStoreChange);
  };
}

export default function Home() {
  const router = useRouter();
  const prefsJson = useSyncExternalStore(
    subscribeStorage,
    () => JSON.stringify(getHomePrefs()),
    () => JSON.stringify(DEFAULT_HOME_PREFS),
  );
  const prefs = JSON.parse(prefsJson) as ReturnType<typeof getHomePrefs>;

  return (
    <div className="home-shell">
      <HomeBackground
        backgroundId={prefs.backgroundId}
        customBackground={prefs.customBackground}
      />

      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-5 py-6">
        <header className="liquid-glass flex items-center justify-between rounded-full px-5 py-3">
          <div className="text-lg font-semibold tracking-tight">OpenLights</div>
          <Link href="/connect" className="glass-chip">
            Connect
          </Link>
        </header>

        <main className="flex flex-1 flex-col justify-end pb-10 pt-16 sm:justify-center">
          <div className="liquid-glass liquid-glass-strong max-w-xl rounded-[32px] p-6 sm:p-8">
            <p className="text-xs uppercase tracking-[0.2em] text-white/60">
              Smart home panel
            </p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
              Your lights, in the rooms they live in.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-white/72">
              A full-screen liquid glass panel for Govee and LIFX. See floor
              lamps, strips, and bulbs as they look at home, then tap to dim,
              color, or set a scene.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/connect"
                className="cta-solid inline-flex h-12 items-center rounded-full bg-white px-6 text-sm font-semibold"
              >
                Open panel
              </Link>
              <button
                type="button"
                className="glass-chip h-12 px-5"
                onClick={() => {
                  enableDemoMode();
                  router.push("/dashboard");
                }}
              >
                Sample home
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
