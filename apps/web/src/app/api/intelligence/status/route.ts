import { connection } from "next/server";
import type { Status } from "@/features/intelligence/protocol";
import { loadKnowledge } from "@/features/intelligence/server/knowledge";
import { selectProvider } from "@/features/intelligence/server/providers";
import { suggestionsFor } from "@/features/intelligence/server/suggestions";
import { voiceHealthy } from "@/features/intelligence/server/voice";

/** Whether AD Intelligence can answer right now, and today's suggested questions. */
export async function GET() {
  await connection();
  const [{ provider, mode }, knowledge, voice] = await Promise.all([selectProvider(), loadKnowledge(), voiceHealthy()]);
  const status: Status = {
    available: provider !== null,
    provider: provider?.id ?? null,
    mode,
    voice,
    suggestions: suggestionsFor(knowledge, Math.floor(Date.now() / 86_400_000)),
  };
  return Response.json(status, { headers: { "cache-control": "no-store" } });
}
