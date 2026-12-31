"use client";

import { FormEvent, useState } from "react";

const PROMPTS = [
  "Warm evening across the home",
  "Neon pulse in the living room",
  "Candle flicker in the bedroom",
  "Sunrise fade for the whole house",
  "Dim every light to 20%",
];

type Props = {
  busy: boolean;
  status: string | null;
  animationLabel: string | null;
  paused: boolean;
  onSubmit: (prompt: string) => Promise<void>;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
};

export function AssistantPanel({
  busy,
  status,
  animationLabel,
  paused,
  onSubmit,
  onPause,
  onResume,
  onStop,
}: Props) {
  const [prompt, setPrompt] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next = prompt.trim();
    if (!next) return;
    await onSubmit(next);
  }

  return (
    <div className="assistant-layout">
      <section className="liquid-glass liquid-glass-strong assistant-main">
        <p className="text-[11px] uppercase tracking-[0.16em] text-white/55">
          Lighting assistant
        </p>
        <h2 className="mt-1 text-xl font-semibold tracking-tight">
          Describe the scene
        </h2>
        <p className="mt-1 text-sm text-white/65">
          Groq plans the colors, brightness, and animations, then OpenLights Cloud
          applies them to your rooms and groups. A local key can be saved in
          Advanced.
        </p>

        <div className="chip-row mt-3">
          {PROMPTS.map((item) => (
            <button
              key={item}
              type="button"
              className="glass-chip"
              disabled={busy}
              onClick={() => {
                setPrompt(item);
                void onSubmit(item);
              }}
            >
              {item}
            </button>
          ))}
        </div>

        <form className="mt-3 flex min-h-0 flex-1 flex-col gap-3" onSubmit={handleSubmit}>
          <textarea
            className="glass-field min-h-[140px] flex-1 resize-none py-3"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Turn the living room into a slow amber breathe"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={busy || prompt.trim().length < 2}
              className="h-11 rounded-full bg-white px-5 text-sm font-semibold text-black disabled:opacity-50"
            >
              {busy ? "Applying…" : "Apply lighting"}
            </button>
            {animationLabel ? (
              <>
                <span className="status-pill">{animationLabel}</span>
                <button
                  type="button"
                  className="glass-chip"
                  onClick={paused ? onResume : onPause}
                >
                  {paused ? "Resume" : "Pause"}
                </button>
                <button type="button" className="glass-chip" onClick={onStop}>
                  Stop
                </button>
              </>
            ) : null}
          </div>
        </form>
        {status ? <p className="mt-3 text-sm text-white/75">{status}</p> : null}
      </section>
    </div>
  );
}
