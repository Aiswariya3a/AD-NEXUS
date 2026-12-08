/**
 * The voice service adapter (SPEC 5.4): Kokoro text-to-speech, running next to the model on the AI workstation
 * (services/voice). Reached only from the server, so its address never reaches the browser.
 *
 * Configuration (apps/web/.env.local):
 *   VOICE_URL   = http://<workstation>:8880   (unset: AD Intelligence is silent, text only)
 *   VOICE_NAME  = a Kokoro voice, e.g. am_michael (default)
 *   VOICE_SPEED = 0.7-1.3, default 1
 */
export const VOICE_MAX_CHARS = 600;

const base = (env: Record<string, string | undefined>) => env.VOICE_URL?.trim().replace(/\/$/, "") || null;

export async function voiceHealthy(env: Record<string, string | undefined> = process.env): Promise<boolean> {
  const url = base(env);
  if (!url) return false;
  try {
    const r = await fetch(`${url}/health`, { signal: AbortSignal.timeout(1500) });
    return r.ok;
  } catch {
    return false;
  }
}

/** The spoken text as WAV audio, or null when the voice service is unavailable. */
export async function synthesize(text: string, signal: AbortSignal, env: Record<string, string | undefined> = process.env): Promise<ArrayBuffer | null> {
  const url = base(env);
  if (!url) return null;
  try {
    const r = await fetch(`${url}/speak`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, voice: env.VOICE_NAME || undefined, speed: Number(env.VOICE_SPEED) || 1 }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
    });
    return r.ok ? await r.arrayBuffer() : null;
  } catch {
    return null;
  }
}
