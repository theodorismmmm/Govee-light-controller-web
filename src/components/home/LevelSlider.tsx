"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

type Props = {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  label: string;
  color?: string;
  tone?: "level" | "temperature";
  compact?: boolean;
  onChange: (value: number) => void;
  onCommit?: (value: number) => void;
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function snap(value: number, min: number, max: number, step: number): number {
  const snapped = Math.round((value - min) / step) * step + min;
  return clamp(snapped, min, max);
}

export function LevelSlider({
  value,
  min = 1,
  max = 100,
  step = 1,
  disabled = false,
  label,
  color = "#ffffff",
  tone = "level",
  compact = false,
  onChange,
  onCommit,
}: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  const span = Math.max(1, max - min);
  const ratio = clamp((value - min) / span, 0, 1);

  function valueFromClientX(clientX: number): number {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return value;
    const t = clamp((clientX - rect.left) / rect.width, 0, 1);
    return snap(min + t * span, min, max, step);
  }

  function commit(next: number) {
    onChange(next);
    onCommit?.(next);
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (disabled) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setActive(true);
    onChange(valueFromClientX(event.clientX));
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (disabled || !active) return;
    onChange(valueFromClientX(event.clientX));
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    if (disabled || !active) return;
    const next = valueFromClientX(event.clientX);
    setActive(false);
    commit(next);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (disabled) return;
    let next = value;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") next = value + step;
    else if (event.key === "ArrowLeft" || event.key === "ArrowDown") next = value - step;
    else if (event.key === "Home") next = min;
    else if (event.key === "End") next = max;
    else if (event.key === "PageUp") next = value + step * 10;
    else if (event.key === "PageDown") next = value - step * 10;
    else return;
    event.preventDefault();
    commit(snap(next, min, max, step));
  }

  return (
    <div
      ref={trackRef}
      className={`level-slider ${active ? "is-active" : ""} ${compact ? "is-compact" : ""}`}
      data-tone={tone}
      data-disabled={disabled ? "true" : "false"}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-disabled={disabled}
      style={{
        ["--slider-fill" as string]: `${ratio * 100}%`,
        ["--slider-color" as string]: color,
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={() => {
        if (!active) return;
        setActive(false);
        onCommit?.(value);
      }}
      onKeyDown={onKeyDown}
    >
      <span className="level-slider-track" aria-hidden />
      <span className="level-slider-fill" aria-hidden />
      <span className="level-slider-thumb" aria-hidden />
      {compact ? null : (
        <span className="level-slider-value" aria-hidden>
          {tone === "temperature" ? `${value}K` : `${value}%`}
        </span>
      )}
    </div>
  );
}
