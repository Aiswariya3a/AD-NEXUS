import { connection } from "next/server";
import type { Status } from "@/features/intelligence/protocol";
import { loadKnowledge } from "@/features/intelligence/server/knowledge";
import { selectProvider } from "@/features/intelligence/server/providers";
import { suggestionsFor } from "@/features/intelligence/server/suggestions";

/** Whether AD Intelligence can answer right now, and today's suggested questions. */
export async function GET() {
  await connection();
  const [{ provider, mode }, knowledge] = await Promise.all([selectProvider(), loadKnowledge()]);
  const status: Status = {
    available: provider !== null,
    provider: provider?.id ?? null,
    mode,
    suggestions: suggestionsFor(knowledge, Math.floor(Date.now() / 86_400_000)),
  };
  return Response.json(status, { headers: { "cache-control": "no-store" } });
}
