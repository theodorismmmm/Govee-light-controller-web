import { PRESETS } from "@/lib/presets";
import { extractJsonObject, parseLightingPlan } from "./plan";
import type { LightCatalogItem, LightingPlan } from "./types";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODELS = ["openai/gpt-oss-120b", "openai/gpt-oss-20b"] as const;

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

function messageText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part) {
          const text = (part as { text?: unknown }).text;
          return typeof text === "string" ? text : "";
        }
        return "";
      })
      .join("");
  }
  return "";
}

function isUnavailableModel(message: string): boolean {
  return /does not exist|do not have access|model_not_found|model not found/i.test(
    message,
  );
}

async function requestPlan(
  model: string,
  options: {
    apiKey: string;
    prompt: string;
    catalog: LightCatalogItem[];
  },
): Promise<LightingPlan> {
  const response = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${options.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      reasoning_effort: "low",
      include_reasoning: false,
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
    choices?: Array<{ message?: { content?: unknown } }>;
  };

  if (!response.ok) {
    throw new Error(json.error?.message || "Groq request failed");
  }

  const content = messageText(json.choices?.[0]?.message?.content);
  if (!content) throw new Error("Groq returned an empty plan");
  return parseLightingPlan(extractJsonObject(content));
}

export async function planLightingWithGroq(options: {
  apiKey: string;
  prompt: string;
  catalog: LightCatalogItem[];
}): Promise<LightingPlan> {
  let lastError: Error | null = null;
  for (const model of GROQ_MODELS) {
    try {
      return await requestPlan(model, options);
    } catch (error) {
      lastError = error instanceof Error ? error : new Error("Groq request failed");
      if (!isUnavailableModel(lastError.message)) throw lastError;
    }
  }
  throw lastError ?? new Error("Groq request failed");
}
