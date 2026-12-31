"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { hsvToRgb, kelvinToRgb } from "@/lib/govee-color";
import {
  setBrightness,
  setColor,
  setColorTemperature,
  setPower,
} from "@/lib/lights-client";
import type { LightAnimation } from "@/lib/ai/types";
import type { DeviceView } from "@/lib/types";
import { deviceKey } from "@/lib/types";

type Frame = {
  power: boolean;
  brightness: number;
  color: { r: number; g: number; b: number };
  colorTem?: number;
};

type Options = {
  devices: DeviceView[];
  onFrame: (keys: string[], frameFor: (device: DeviceView, index: number) => Frame) => void;
};

function frameForKind(
  kind: LightAnimation["kind"],
  t: number,
  index: number,
  count: number,
): Frame {
  if (kind === "breathe") {
    const wave = (Math.sin(t * Math.PI * 2) + 1) / 2;
    return {
      power: true,
      brightness: Math.round(18 + wave * 70),
      color: { r: 255, g: 176, b: 92 },
      colorTem: 2700,
    };
  }
  if (kind === "pulse") {
    const on = Math.sin(t * Math.PI * 6) > 0;
    return {
      power: true,
      brightness: on ? 100 : 18,
      color: { r: 255, g: 40, b: 160 },
    };
  }
  if (kind === "rainbow" || kind === "wave") {
    const hue = (t * 360 + (kind === "wave" ? (index / Math.max(count, 1)) * 80 : 0)) % 360;
    return {
      power: true,
      brightness: 88,
      color: hsvToRgb(hue, 0.85, 1),
    };
  }
  if (kind === "candle") {
    const flicker = 0.55 + Math.random() * 0.45;
    return {
      power: true,
      brightness: Math.round(28 + flicker * 40),
      color: { r: 255, g: Math.round(120 + flicker * 40), b: 40 },
      colorTem: 2200,
    };
  }
  if (kind === "sunrise") {
    const kelvin = Math.round(2200 + t * 2800);
    return {
      power: true,
      brightness: Math.round(12 + t * 78),
      color: kelvinToRgb(kelvin),
      colorTem: kelvin,
    };
  }
  const kelvin = Math.round(5000 - t * 2800);
  return {
    power: true,
    brightness: Math.round(80 - t * 62),
    color: kelvinToRgb(kelvin),
    colorTem: kelvin,
  };
}

export function useLightingAnimator({ devices, onFrame }: Options) {
  const [active, setActive] = useState<LightAnimation | null>(null);
  const [paused, setPaused] = useState(false);
  const startedAt = useRef(0);
  const pausedElapsed = useRef(0);
  const lastPush = useRef(0);
  const targetsRef = useRef<DeviceView[]>([]);

  const stop = useCallback(() => {
    setActive(null);
    setPaused(false);
    pausedElapsed.current = 0;
  }, []);

  const start = useCallback((animation: LightAnimation, targets: DeviceView[]) => {
    targetsRef.current = targets;
    startedAt.current = Date.now();
    pausedElapsed.current = 0;
    lastPush.current = 0;
    setPaused(false);
    setActive(animation);
  }, []);

  const pause = useCallback(() => {
    if (!active || paused) return;
    pausedElapsed.current = Date.now() - startedAt.current;
    setPaused(true);
  }, [active, paused]);

  const resume = useCallback(() => {
    if (!active || !paused) return;
    startedAt.current = Date.now() - pausedElapsed.current;
    setPaused(false);
  }, [active, paused]);

  useEffect(() => {
    if (!active || paused) return;
    let cancelled = false;

    const tick = async () => {
      if (cancelled) return;
      const elapsed = Date.now() - startedAt.current;
      const duration = Math.max(active.durationMs, 2000);
      let t = elapsed / duration;
      if (t >= 1) {
        if (active.loop && active.kind !== "sunrise" && active.kind !== "sunset") {
          startedAt.current = Date.now();
          t = 0;
        } else {
          t = 1;
        }
      }

      const targets =
        targetsRef.current.length > 0
          ? targetsRef.current
          : devices.filter((device) => device.kind === "device" || !device.kind);
      const keys = targets.map((device) => deviceKey(device));
      onFrame(keys, (device, index) =>
        frameForKind(active.kind, Math.min(t, 1), index, targets.length),
      );

      const now = Date.now();
      if (now - lastPush.current > 700) {
        lastPush.current = now;
        await Promise.allSettled(
          targets.map(async (device, index) => {
            const frame = frameForKind(active.kind, Math.min(t, 1), index, targets.length);
            const provider = device.provider ?? "govee";
            await setPower(device.sku, device.device, true, provider);
            await setColor(device.sku, device.device, frame.color, provider);
            await setBrightness(device.sku, device.device, frame.brightness, provider);
            if (frame.colorTem) {
              await setColorTemperature(device.sku, device.device, frame.colorTem, provider);
            }
          }),
        );
      }

      if (t >= 1 && (!active.loop || active.kind === "sunrise" || active.kind === "sunset")) {
        setActive(null);
      }
    };

    const id = window.setInterval(() => {
      void tick();
    }, 180);
    void tick();
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [active, paused, devices, onFrame]);

  return { active, paused, start, stop, pause, resume };
}
