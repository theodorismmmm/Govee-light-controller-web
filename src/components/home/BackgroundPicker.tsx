"use client";

import { useRef, useState } from "react";
import {
  CUSTOM_BACKGROUND_ID,
  HOME_BACKGROUNDS,
  fileToWallpaper,
} from "@/lib/backgrounds";

type Props = {
  backgroundId: string;
  customBackground: string | null;
  onSelect: (id: string) => void;
  onCustom: (dataUrl: string) => void;
  onClose: () => void;
};

export function BackgroundPicker({
  backgroundId,
  customBackground,
  onSelect,
  onCustom,
  onClose,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const dataUrl = await fileToWallpaper(file);
      onCustom(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not use that photo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 p-3 sm:items-center sm:p-4">
      <button
        type="button"
        className="absolute inset-0"
        aria-label="Close background picker"
        onClick={onClose}
      />
      <div className="liquid-glass liquid-glass-strong animate-sheet relative z-10 max-h-[min(92dvh,720px)] w-full max-w-2xl overflow-y-auto rounded-[28px] p-4 pb-5 scroll-thin sm:p-5 sm:pb-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Background</h2>
            <p className="mt-1 text-sm text-white/65">
              Choose a room photo for the full-screen panel, or upload your own.
            </p>
          </div>
          <button type="button" className="glass-chip" onClick={onClose}>
            Done
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {HOME_BACKGROUNDS.map((item) => {
            const active = backgroundId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`overflow-hidden rounded-2xl border text-left transition ${
                  active ? "border-white" : "border-white/15 hover:border-white/40"
                }`}
              >
                <span
                  className="block h-14 bg-cover bg-center sm:h-24"
                  style={{ backgroundImage: `url(${item.src})` }}
                />
                <span className="block px-3 py-2 text-sm">{item.name}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className={`overflow-hidden rounded-2xl border text-left transition ${
              backgroundId === CUSTOM_BACKGROUND_ID
                ? "border-white"
                : "border-white/15 hover:border-white/40"
            }`}
          >
            <span
              className="flex h-14 flex-col items-center justify-center gap-1 bg-white/8 text-sm text-white/80 sm:h-24"
              style={
                customBackground
                  ? {
                      backgroundImage: `url("${customBackground}")`,
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                    }
                  : undefined
              }
            >
              {customBackground ? null : (
                <>
                  <span className="text-2xl leading-none">+</span>
                  <span>{busy ? "Uploading…" : "Upload photo"}</span>
                </>
              )}
            </span>
            <span className="block px-3 py-2 text-sm">Custom</span>
          </button>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
        {error ? <p className="mt-3 text-sm text-white/80">{error}</p> : null}
      </div>
    </div>
  );
}
