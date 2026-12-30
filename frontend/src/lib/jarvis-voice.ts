import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabase';

// ---------------------------------------------------------------------------
// JARVIS voice output: ElevenLabs via server-side proxy, with graceful
// fallback to the local OpenJarvis speech backend.
//
// The ElevenLabs key is stored server-side (edge function secret) and never
// reaches the frontend: this module only ever sends the text to speak.
// ---------------------------------------------------------------------------

export interface VoiceHealth {
  available: boolean;
  backend: 'elevenlabs' | 'local';
}

export interface SpeechRequestOptions {
  voiceId?: string;
  speed?: number;
  signal?: AbortSignal;
}

const FN_BASE = `${SUPABASE_URL.replace(/\/+$/, '')}/functions/v1/jarvis-voice`;

let elevenLabsProbe: Promise<boolean> | null = null;

/** Probe the ElevenLabs proxy once; cached while available, retried when not. */
export function probeElevenLabs(): Promise<boolean> {
  if (!elevenLabsProbe) {
    elevenLabsProbe = (async () => {
      if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return false;
      try {
        const res = await fetch(`${FN_BASE}/health`, {
          headers: { Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
        });
        if (!res.ok) return false;
        const data = await res.json();
        return data?.available === true;
      } catch {
        return false;
      }
    })().catch(() => false);
    // When unavailable, forget the cache so a later call retries (e.g. the
    // key was added to the server mid-session).
    void elevenLabsProbe.then((ok) => {
      if (!ok) elevenLabsProbe = null;
    });
  }
  return elevenLabsProbe;
}

/**
 * Synthesize speech: ElevenLabs cloud voice when configured (default British
 * JARVIS voice), otherwise the provided local fallback.
 */
export async function synthesizeWithFallback(
  text: string,
  opts: SpeechRequestOptions | undefined,
  localFallback: (text: string, opts: SpeechRequestOptions | undefined) => Promise<Blob>,
): Promise<{ blob: Blob; backend: 'elevenlabs' | 'local' }> {
  const useCloud = await probeElevenLabs();
  if (useCloud) {
    try {
      const res = await fetch(FN_BASE, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text,
          voice_id: opts?.voiceId || undefined,
          speed: opts?.speed,
        }),
        signal: opts?.signal,
      });
      if (res.ok) {
        const blob = await res.blob();
        if (blob.size > 0) return { blob, backend: 'elevenlabs' };
      } else if (res.status !== 503) {
        // 503 = not configured; other statuses are real errors worth raising
        // so the user sees them instead of silently switching voices.
        let message = `Voice synthesis failed (${res.status})`;
        try {
          const body = await res.json();
          if (typeof body?.error === 'string') message = body.error;
        } catch {
          // non-JSON error body
        }
        throw new Error(message);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      if (err instanceof Error && err.message.startsWith('Voice synthesis failed')) throw err;
      // Network failure — fall through to the local backend below.
    }
  }
  const blob = await localFallback(text, opts);
  return { blob, backend: 'local' };
}

/** Health of whichever backend would actually be used right now. */
export async function fetchVoiceHealth(
  localHealth: () => Promise<{ available: boolean }>,
): Promise<VoiceHealth> {
  const useCloud = await probeElevenLabs();
  if (useCloud) return { available: true, backend: 'elevenlabs' };
  try {
    const health = await localHealth();
    return { available: health.available, backend: 'local' };
  } catch {
    return { available: false, backend: 'local' };
  }
}
