"use client";

import { useId } from "react";
import { rgbToHex } from "@/lib/govee-color";
import { detectFixture, type FixtureKind } from "@/lib/home";
import type { DeviceView } from "@/lib/types";

type Props = {
  device: DeviceView;
  size?: number;
  kind?: FixtureKind;
};

function glowOpacity(device: DeviceView): number {
  if (!device.state.power) return 0.08;
  return 0.12 + (device.state.brightness / 100) * 0.88;
}

export function LightFixture({ device, size = 92, kind }: Props) {
  const uid = useId().replace(/:/g, "");
  const fixture = kind ?? detectFixture(device);
  const hex = rgbToHex(
    device.state.color.r,
    device.state.color.g,
    device.state.color.b,
  );
  const on = device.state.power;
  const brightness = device.state.brightness;
  const glow = on ? hex : "#3a3d46";
  const opacity = glowOpacity(device);
  const shell = on ? glow : "#c5c9d1";
  const strength = on ? 0.12 + (brightness / 100) * 0.88 : 0;

  return (
    <div
      className="fixture-glow relative mx-auto"
      style={{
        width: size,
        height: size,
        ["--glow" as string]: on ? `${hex}cc` : "transparent",
        ["--glow-strength" as string]: String(strength),
        opacity: on ? 1 : 0.78,
      }}
      aria-hidden
    >
      <svg viewBox="0 0 120 120" width={size} height={size}>
        <defs>
          <radialGradient id={`${uid}-glow`} cx="50%" cy="48%" r="58%">
            <stop offset="0%" stopColor={glow} stopOpacity={opacity} />
            <stop offset="62%" stopColor={glow} stopOpacity={on ? 0.32 : 0.08} />
            <stop offset="100%" stopColor={glow} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${uid}-metal`} x1="0" x2="1" y1="0" y2="1">
            <stop offset="0%" stopColor="#f7f7f8" />
            <stop offset="45%" stopColor="#c5c9d1" />
            <stop offset="100%" stopColor="#8b9099" />
          </linearGradient>
          <linearGradient id={`${uid}-column`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor={shell} stopOpacity={on ? 0.55 : 0.35} />
            <stop offset="38%" stopColor={on ? "#fff7ea" : "#eef0f3"} stopOpacity={on ? 0.95 : 0.7} />
            <stop offset="100%" stopColor={shell} stopOpacity={on ? 0.7 : 0.4} />
          </linearGradient>
          <linearGradient id={`${uid}-strip`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor={glow} stopOpacity={on ? 0.35 : 0.12} />
            <stop offset="50%" stopColor={glow} stopOpacity={opacity} />
            <stop offset="100%" stopColor={glow} stopOpacity={on ? 0.35 : 0.12} />
          </linearGradient>
        </defs>

        <ellipse cx="60" cy="66" rx="50" ry="42" fill={`url(#${uid}-glow)`} />

        {fixture === "bulb" ? (
          <Bulb uid={uid} color={hex} on={on} brightness={brightness} />
        ) : null}
        {fixture === "strip" ? <Strip uid={uid} glow={glow} on={on} /> : null}
        {fixture === "neon" ? <Neon glow={glow} on={on} /> : null}
        {fixture === "floorLamp" ? <FloorLamp uid={uid} glow={glow} on={on} /> : null}
        {fixture === "tableLamp" ? <TableLamp uid={uid} shell={shell} on={on} /> : null}
        {fixture === "lightBar" ? <LightBars uid={uid} glow={glow} on={on} /> : null}
        {fixture === "panel" ? <Panels glow={glow} on={on} /> : null}
        {fixture === "ceiling" ? <Ceiling uid={uid} shell={shell} on={on} /> : null}
        {fixture === "outdoor" ? <Outdoor uid={uid} glow={glow} on={on} /> : null}
        {fixture === "group" ? <Group glow={glow} on={on} /> : null}
      </svg>
    </div>
  );
}

function Bulb({
  uid,
  color,
  on,
  brightness,
}: {
  uid: string;
  color: string;
  on: boolean;
  brightness: number;
}) {
  const lit = on ? Math.max(0.08, brightness / 100) : 0;
  const glass = on ? color : "#d5d8de";

  return (
    <g>
      <defs>
        <radialGradient id={`${uid}-glass`} cx="38%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity={on ? 0.28 + lit * 0.55 : 0.28} />
          <stop offset="28%" stopColor={glass} stopOpacity={on ? 0.28 + lit * 0.62 : 0.42} />
          <stop offset="72%" stopColor={glass} stopOpacity={on ? 0.38 + lit * 0.52 : 0.55} />
          <stop offset="100%" stopColor={on ? color : "#8d929c"} stopOpacity={on ? 0.45 + lit * 0.5 : 0.7} />
        </radialGradient>
        <radialGradient id={`${uid}-core`} cx="50%" cy="46%" r="48%">
          <stop offset="0%" stopColor="#fffdf6" stopOpacity={on ? 0.35 + lit * 0.65 : 0} />
          <stop offset="42%" stopColor={color} stopOpacity={on ? 0.2 + lit * 0.7 : 0} />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-base`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="#8d9098" />
          <stop offset="38%" stopColor="#e7e9ee" />
          <stop offset="62%" stopColor="#b7bbc3" />
          <stop offset="100%" stopColor="#6f737c" />
        </linearGradient>
      </defs>

      <ellipse
        cx="60"
        cy="46"
        rx={on ? 18 + lit * 16 : 22}
        ry={on ? 16 + lit * 16 : 20}
        fill={color}
        fillOpacity={on ? 0.08 + lit * 0.42 : 0}
      />

      <path
        d="M60 12c-17.2 0-29.4 13.2-29.4 29.4 0 9.6 4.2 16.4 8.8 21.2 3.2 3.3 5.2 6.6 5.8 10.2h29.6c.6-3.6 2.6-6.9 5.8-10.2 4.6-4.8 8.8-11.6 8.8-21.2C89.4 25.2 77.2 12 60 12z"
        fill={`url(#${uid}-glass)`}
        stroke="rgba(255,255,255,0.78)"
        strokeWidth="1.4"
      />
      <ellipse cx="60" cy="40" rx="16" ry="18" fill={`url(#${uid}-core)`} />

      <path
        d="M52.5 46.5c1.6-7.4 4.2-12.2 7.5-12.2s5.9 4.8 7.5 12.2"
        fill="none"
        stroke={on ? "#fff6d8" : "rgba(90,94,102,0.55)"}
        strokeWidth={on ? 1.7 : 1.2}
        strokeLinecap="round"
        opacity={on ? 0.25 + lit * 0.75 : 0.55}
      />
      <path
        d="M54.2 47.2c1.1 3.4 2.2 5.2 5.8 5.2s4.7-1.8 5.8-5.2"
        fill="none"
        stroke={on ? "#ffe7a3" : "rgba(90,94,102,0.4)"}
        strokeWidth="1.1"
        opacity={on ? 0.9 : 0.45}
      />
      <circle cx="60" cy="41" r={on ? 2.2 + lit * 1.8 : 2.2} fill={on ? "#fffdf4" : "#c5c9d1"} fillOpacity={on ? 0.4 + lit * 0.6 : 0.7} />

      <path
        d="M49 24c2.4-5.2 6.4-8.2 11.2-8.6"
        fill="none"
        stroke="white"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity={on ? 0.55 : 0.28}
      />
      <ellipse cx="50" cy="34" rx="5.5" ry="9" fill="white" fillOpacity={on ? 0.28 : 0.12} />

      <path
        d="M48.2 72.4h23.6c.4 2.2.2 3.6-.8 4.6H49c-1-1-.2-2.4-.8-4.6z"
        fill={`url(#${uid}-base)`}
      />
      <rect x="48.5" y="77.2" width="23" height="4.2" rx="1.2" fill="#9aa0aa" />
      <rect x="49.6" y="81.6" width="20.8" height="3.8" rx="1.1" fill="#b7bcc4" />
      <rect x="50.8" y="85.6" width="18.4" height="3.6" rx="1.1" fill="#8f949e" />
      <rect x="52.2" y="89.4" width="15.6" height="3.4" rx="1.1" fill="#aeb3bb" />
      <rect x="54" y="93" width="12" height="3.2" rx="1.2" fill="#7c818a" />
      <ellipse cx="60" cy="97.4" rx="4.2" ry="1.8" fill="#5e636c" />
      <path
        d="M50 78.4h20"
        stroke="rgba(255,255,255,0.35)"
        strokeWidth="0.8"
      />
    </g>
  );
}

function Strip({ uid, glow, on }: { uid: string; glow: string; on: boolean }) {
  const leds = [24, 34, 44, 54, 64, 74, 84, 94];
  return (
    <g>
      <path
        d="M14 70c10-18 22-26 46-26s36 8 46 26"
        fill="none"
        stroke={`url(#${uid}-strip)`}
        strokeWidth="16"
        strokeLinecap="round"
      />
      <path
        d="M16 70c9-16 20-23 44-23s35 7 44 23"
        fill="none"
        stroke="#1c1f26"
        strokeWidth="9"
        strokeLinecap="round"
      />
      {leds.map((x, i) => (
        <circle
          key={x}
          cx={x}
          cy={62 - Math.sin((i / (leds.length - 1)) * Math.PI) * 12}
          r="2.7"
          fill={on ? glow : "#8d929c"}
          fillOpacity={on ? 0.98 : 0.5}
        />
      ))}
      <path
        d="M22 86h76"
        stroke="rgba(255,255,255,0.16)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </g>
  );
}

function Neon({ glow, on }: { glow: string; on: boolean }) {
  return (
    <g>
      <path
        d="M22 84c6-30 16-46 38-46s32 16 38 46"
        fill="none"
        stroke={on ? glow : "#6d727c"}
        strokeWidth="12"
        strokeLinecap="round"
        opacity={on ? 0.28 : 0.18}
      />
      <path
        d="M22 84c6-30 16-46 38-46s32 16 38 46"
        fill="none"
        stroke={on ? glow : "#9aa0aa"}
        strokeWidth="7"
        strokeLinecap="round"
        opacity={on ? 0.98 : 0.55}
      />
      <path
        d="M28 80c5-24 14-36 32-36s27 12 32 36"
        fill="none"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
        opacity={on ? 0.45 : 0.12}
      />
    </g>
  );
}

function FloorLamp({ uid, glow, on }: { uid: string; glow: string; on: boolean }) {
  return (
    <g>
      <ellipse
        cx="60"
        cy="104"
        rx="26"
        ry="6"
        fill={on ? glow : "#8b9099"}
        fillOpacity={on ? 0.28 : 0.35}
      />
      <rect
        x="50"
        y="14"
        width="20"
        height="78"
        rx="10"
        fill={`url(#${uid}-column)`}
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="1.2"
      />
      <rect
        x="56"
        y="20"
        width="5"
        height="66"
        rx="2.5"
        fill="white"
        fillOpacity={on ? 0.38 : 0.12}
      />
      <rect x="54" y="90" width="12" height="8" rx="2" fill={`url(#${uid}-metal)`} />
      <ellipse cx="60" cy="102" rx="20" ry="5.5" fill={`url(#${uid}-metal)`} />
      <ellipse cx="60" cy="101" rx="12" ry="2.4" fill="white" fillOpacity="0.28" />
    </g>
  );
}

function TableLamp({ uid, shell, on }: { uid: string; shell: string; on: boolean }) {
  return (
    <g>
      <path
        d="M34 60c2-20 12-34 26-34s24 14 26 34H34z"
        fill={shell}
        fillOpacity={on ? 0.92 : 0.58}
        stroke="rgba(255,255,255,0.5)"
        strokeWidth="1.2"
      />
      <ellipse cx="60" cy="60" rx="26" ry="5" fill={on ? "#fff4df" : "#d7dbe2"} fillOpacity={on ? 0.55 : 0.35} />
      <rect x="56.5" y="60" width="7" height="26" rx="2" fill={`url(#${uid}-metal)`} />
      <ellipse cx="60" cy="90" rx="18" ry="5" fill={`url(#${uid}-metal)`} />
    </g>
  );
}

function LightBars({ uid, glow, on }: { uid: string; glow: string; on: boolean }) {
  return (
    <g>
      <rect
        x="30"
        y="16"
        width="16"
        height="78"
        rx="8"
        fill={on ? glow : "#c5c9d1"}
        fillOpacity={on ? 0.95 : 0.5}
        stroke="rgba(255,255,255,0.4)"
        strokeWidth="1.1"
      />
      <rect
        x="74"
        y="16"
        width="16"
        height="78"
        rx="8"
        fill={on ? glow : "#c5c9d1"}
        fillOpacity={on ? 0.95 : 0.5}
        stroke="rgba(255,255,255,0.4)"
        strokeWidth="1.1"
      />
      <rect x="35" y="22" width="5" height="64" rx="2.5" fill="white" fillOpacity={on ? 0.34 : 0.12} />
      <rect x="79" y="22" width="5" height="64" rx="2.5" fill="white" fillOpacity={on ? 0.34 : 0.12} />
      <rect x="32" y="94" width="12" height="6" rx="2" fill={`url(#${uid}-metal)`} />
      <rect x="76" y="94" width="12" height="6" rx="2" fill={`url(#${uid}-metal)`} />
      <ellipse cx="38" cy="104" rx="12" ry="4" fill="#8b9099" />
      <ellipse cx="82" cy="104" rx="12" ry="4" fill="#8b9099" />
    </g>
  );
}

function Panels({ glow, on }: { glow: string; on: boolean }) {
  const hex = (cx: number, cy: number) => {
    const r = 14;
    return Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
    }).join(" ");
  };
  return (
    <g>
      {[
        [44, 40],
        [76, 40],
        [60, 66],
        [44, 92],
        [76, 92],
      ].map(([cx, cy]) => (
        <polygon
          key={`${cx}-${cy}`}
          points={hex(cx, cy)}
          fill={on ? glow : "#c5c9d1"}
          fillOpacity={on ? 0.9 : 0.42}
          stroke="rgba(255,255,255,0.5)"
          strokeWidth="1.2"
        />
      ))}
    </g>
  );
}

function Ceiling({ uid, shell, on }: { uid: string; shell: string; on: boolean }) {
  return (
    <g>
      <rect x="56" y="14" width="8" height="18" rx="2" fill={`url(#${uid}-metal)`} />
      <ellipse cx="60" cy="50" rx="32" ry="12" fill={shell} fillOpacity={on ? 0.92 : 0.55} />
      <ellipse cx="60" cy="48" rx="20" ry="6" fill="white" fillOpacity={on ? 0.38 : 0.12} />
      <ellipse cx="60" cy="62" rx="18" ry="5" fill={shell} fillOpacity={on ? 0.35 : 0.16} />
    </g>
  );
}

function Outdoor({ uid, glow, on }: { uid: string; glow: string; on: boolean }) {
  return (
    <g>
      <path d="M36 56h48l-8-24H44z" fill={`url(#${uid}-metal)`} />
      <ellipse cx="60" cy="58" rx="18" ry="7" fill={on ? glow : "#cfd3da"} fillOpacity={on ? 0.95 : 0.5} />
      <rect x="56.5" y="60" width="7" height="32" rx="2" fill={`url(#${uid}-metal)`} />
      <ellipse cx="60" cy="96" rx="14" ry="4" fill="#8b9099" />
    </g>
  );
}

function Group({ glow, on }: { glow: string; on: boolean }) {
  return (
    <g>
      <rect x="28" y="34" width="12" height="52" rx="6" fill={on ? glow : "#c5c9d1"} fillOpacity={on ? 0.7 : 0.38} />
      <ellipse cx="34" cy="90" rx="10" ry="3.5" fill="#8b9099" />
      <rect x="80" y="34" width="12" height="52" rx="6" fill={on ? glow : "#c5c9d1"} fillOpacity={on ? 0.7 : 0.38} />
      <ellipse cx="86" cy="90" rx="10" ry="3.5" fill="#8b9099" />
      <rect
        x="50"
        y="22"
        width="20"
        height="64"
        rx="10"
        fill={on ? glow : "#d7dbe2"}
        fillOpacity={on ? 0.95 : 0.5}
      />
      <rect x="56" y="28" width="5" height="50" rx="2.5" fill="white" fillOpacity={on ? 0.32 : 0.12} />
      <ellipse cx="60" cy="92" rx="16" ry="4.5" fill="#8b9099" />
    </g>
  );
}
