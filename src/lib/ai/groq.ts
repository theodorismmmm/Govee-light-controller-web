import { PRESETS } from "@/lib/presets";
import { extractJsonObject, parseLightingPlan } from "./plan";
import type { LightCatalogItem, LightingPlan } from "./types";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "llama-3.3-70b-versatile";

const SYSTEM_PROMPT = `You are the lighting director for OpenLights Cloud.
Return ONLY a JSON object with this shape:
{
  "reply": "short professional confirmation",
  "commands": [
    {
      "target": { "scope": "all" | "room" | "group" | "lights", "room"?: string, "group"?: string, "deviceKeys"?: string[] },
      "power"?: boolean,
      "brightness"?: 1-100,
      "color"?: { "r": 0-255, "g": 0-255, "b": 0-255 },
      "colorTem"?: 2000-9000,
      "presetId"?: string
    }
  ],
  "animation": null | {
    "kind": "breathe" | "pulse" | "rainbow" | "candle" | "sunrise" | "sunset" | "wave",
    "target": { "scope": "all" | "room" | "group" | "lights", "room"?: string, "group"?: string, "deviceKeys"?: string[] },
    "durationMs": 2000-120000,
    "loop": boolean
  }
}
Use only rooms, groups, and device keys from the catalog. Prefer presets when they match: ${PRESETS.map((p) => p.id).join(", ")}.
If the user asks for motion, mood cycles, parties, sunrises, or flicker, include an animation. Keep replies concise.`;

export async function planLightingWithGroq(options: {
  apiKey: string;
  prompt: string;
  catalog: LightCatalogItem[];
}): Promise<LightingPlan> {
  const response = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${options.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: JSON.stringify({
            request: options.prompt,
            catalog: options.catalog,
          }),
        },
      ],
    }),
  });

  const json = (await response.json()) as {
    error?: { message?: string };
    choices?: Array<{ message?: { content?: string } }>;
  };

  if (!response.ok) {
    throw new Error(json.error?.message || "Groq request failed");
  }

  const content = json.choices?.[0]?.message?.content;
  if (!content) throw new Error("Groq returned an empty plan");
  return parseLightingPlan(extractJsonObject(content));
}
