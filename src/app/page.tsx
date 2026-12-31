"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { AuthControls } from "@/components/auth/AuthControls";
import { HomeBackground } from "@/components/home/HomeBackground";
import { BRAND } from "@/lib/brand";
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
    <div className="home-shell page-fit">
      <HomeBackground
        backgroundId={prefs.backgroundId}
        customBackground={prefs.customBackground}
      />

      <div className="page-fit-inner relative z-10 mx-auto flex h-full w-full max-w-6xl flex-col px-4 py-3 sm:px-6 sm:py-4">
        <header className="liquid-glass flex items-center justify-between rounded-full px-4 py-2.5 sm:px-5">
          <div>
            <div className="text-base font-semibold tracking-tight sm:text-lg">
              {BRAND.name}
            </div>
            <div className="hidden text-xs text-white/55 sm:block">
              Lighting operations for connected homes
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/connect" className="glass-chip">
              Connect
            </Link>
            <AuthControls />
          </div>
        </header>

        <main className="grid min-h-0 flex-1 items-center gap-4 py-3 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="liquid-glass liquid-glass-strong rounded-[28px] p-5 sm:p-7">
            <p className="text-[11px] uppercase tracking-[0.2em] text-white/60">
              Cloud lighting panel
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-5xl">
              Every room, group, and scene in one view.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/72 sm:text-base">
              {BRAND.tagline} Control Govee and LIFX fixtures, build groups,
              schedule scenes, and ask the Groq assistant to run lighting
              animations.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/connect"
                className="cta-solid inline-flex h-11 items-center rounded-full bg-white px-5 text-sm font-semibold"
              >
                Open panel
              </Link>
              <button
                type="button"
                className="glass-chip h-11 px-5"
                onClick={() => {
                  enableDemoMode();
                  router.push("/dashboard");
                }}
              >
                Sample home
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            {[
              ["Rooms and fixtures", "See lamps, strips, and bulbs as they appear at home."],
              ["Groups tab", "Make a set once, then dim, color, or animate it together."],
              ["Groq assistant", "Ask for a sunset fade, neon pulse, or whole-home dim."],
            ].map(([title, copy]) => (
              <div key={title} className="liquid-glass rounded-[22px] px-4 py-3">
                <div className="text-sm font-semibold">{title}</div>
                <p className="mt-1 text-sm text-white/65">{copy}</p>
              </div>
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}
