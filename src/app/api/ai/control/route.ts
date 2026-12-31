import { planLightingWithGroq } from "@/lib/ai/groq";
import type { LightCatalogItem } from "@/lib/ai/types";

type Body = {
  prompt?: string;
  catalog?: LightCatalogItem[];
};

export async function POST(request: Request) {
  try {
    const headerKey = request.headers.get("x-groq-api-key")?.trim();
    const apiKey = headerKey || process.env.GROQ_API_KEY?.trim();
    if (!apiKey) {
      return Response.json(
        { error: "Add a Groq API key to use the lighting assistant." },
        { status: 401 },
      );
    }

    const body = (await request.json()) as Body;
    const prompt = body.prompt?.trim() ?? "";
    if (prompt.length < 2) {
      return Response.json({ error: "Describe the lighting you want." }, { status: 400 });
    }

    const catalog = Array.isArray(body.catalog) ? body.catalog : [];
    const plan = await planLightingWithGroq({ apiKey, prompt, catalog });
    return Response.json(plan, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Assistant failed";
    const status = /api key|unauthorized|invalid/i.test(message) ? 401 : 502;
    return Response.json({ error: message }, { status });
  }
}
