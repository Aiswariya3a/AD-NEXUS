import { connection } from "next/server";
import { VOICE_MAX_CHARS, synthesize } from "@/features/intelligence/server/voice";

/** A sentence of AD Intelligence's answer, spoken by the voice service. Nothing is logged or stored. */
export async function POST(request: Request) {
  await connection();
  const body = (await request.json().catch(() => null)) as { text?: unknown } | null;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text || text.length > VOICE_MAX_CHARS) return new Response(null, { status: 400 });
  const audio = await synthesize(text, request.signal);
  if (!audio) return new Response(null, { status: 503 });
  return new Response(audio, { headers: { "content-type": "audio/wav", "cache-control": "no-store" } });
}
