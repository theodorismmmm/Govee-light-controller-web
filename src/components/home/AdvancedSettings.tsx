"use client";

import { FormEvent, useState } from "react";
import { getGroqApiKey, setGroqApiKey } from "@/lib/storage";

export function AdvancedSettings() {
  const [keyDraft, setKeyDraft] = useState(() => getGroqApiKey() ?? "");
  const [saved, setSaved] = useState(Boolean(getGroqApiKey()));
  const [notice, setNotice] = useState<string | null>(null);

  function onSave(e: FormEvent) {
    e.preventDefault();
    setGroqApiKey(keyDraft);
    const nextSaved = Boolean(keyDraft.trim());
    setSaved(nextSaved);
    setNotice(nextSaved ? "Groq key saved in this browser." : "Local Groq key cleared.");
  }

  function onClear() {
    setKeyDraft("");
    setGroqApiKey("");
    setSaved(false);
    setNotice("Local Groq key cleared.");
  }

  return (
    <div className="advanced-layout">
      <section className="liquid-glass liquid-glass-strong advanced-panel">
        <p className="text-[11px] uppercase tracking-[0.16em] text-white/55">
          Advanced
        </p>
        <h2 className="mt-1 text-xl font-semibold tracking-tight">
          Local settings
        </h2>
        <p className="mt-1 max-w-xl text-sm text-white/65">
          The lighting assistant can use a Groq key stored only in this browser.
          A server key is used when no local key is saved.
        </p>

        <form className="mt-4 max-w-xl" onSubmit={onSave}>
          <label className="block">
            <span className="mb-1.5 block text-xs uppercase tracking-[0.14em] text-white/55">
              Groq API key
            </span>
            <input
              className="glass-field"
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
              placeholder="gsk_…"
            />
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="submit"
              className="h-11 rounded-full bg-white px-5 text-sm font-semibold text-black"
            >
              {saved ? "Update key" : "Save key"}
            </button>
            {saved ? (
              <button type="button" className="glass-chip" onClick={onClear}>
                Clear key
              </button>
            ) : null}
            <span className="status-pill">
              {saved ? "Local key saved" : "No local key"}
            </span>
          </div>
        </form>
        {notice ? <p className="mt-3 text-sm text-white/75">{notice}</p> : null}
      </section>
    </div>
  );
}
