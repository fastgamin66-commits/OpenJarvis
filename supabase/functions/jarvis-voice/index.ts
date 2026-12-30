// ElevenLabs TTS proxy for JARVIS voice output.
//
// The API key lives only as a Supabase edge function secret
// (ELEVENLABS_API_KEY) — never in frontend JavaScript or browser storage.
// The frontend calls this function with just the text to speak; the key is
// attached server-side. When the secret is not configured the function
// reports { available: false } so the frontend can fall back to the local
// OpenJarvis speech backend.

import { corsHeaders } from '../_shared/cors.ts';

const ELEVENLABS_API_BASE = 'https://api.elevenlabs.io';
// British-inspired "Daniel" voice — mature, calm, JARVIS-like.
const DEFAULT_VOICE_ID = 'onwK8eLdtkzTHCgWJtrS';
const DEFAULT_MODEL_ID = 'eleven_turbo_v2_5';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders() });
  }

  const apiKey = Deno.env.get('ELEVENLABS_API_KEY') ?? '';

  try {
    const url = new URL(req.url);

    // GET /health — frontend probe to decide whether to use ElevenLabs.
    if (req.method === 'GET' && url.pathname.endsWith('/health')) {
      return new Response(
        JSON.stringify({ available: apiKey.length > 0, backend: 'elevenlabs' }),
        { status: 200, headers: { ...corsHeaders(), 'Content-Type': 'application/json' } },
      );
    }

    if (req.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405,
        headers: { ...corsHeaders(), 'Content-Type': 'application/json' },
      });
    }

    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: 'Voice service is not configured', available: false }),
        { status: 503, headers: { ...corsHeaders(), 'Content-Type': 'application/json' } },
      );
    }

    let body: { text?: unknown; voice_id?: unknown; speed?: unknown };
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
        status: 400,
        headers: { ...corsHeaders(), 'Content-Type': 'application/json' },
      });
    }

    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (!text || text.length > 5000) {
      return new Response(
        JSON.stringify({ error: 'Provide text of 1-5000 characters' }),
        { status: 400, headers: { ...corsHeaders(), 'Content-Type': 'application/json' } },
      );
    }

    const voiceId =
      typeof body.voice_id === 'string' && body.voice_id.trim()
        ? body.voice_id.trim()
        : DEFAULT_VOICE_ID;
    const speed =
      typeof body.speed === 'number' && body.speed >= 0.7 && body.speed <= 1.2
        ? body.speed
        : 1.0;

    const upstream = await fetch(
      `${ELEVENLABS_API_BASE}/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg',
        },
        body: JSON.stringify({
          text,
          model_id: DEFAULT_MODEL_ID,
          voice_settings: { stability: 0.55, similarity_boost: 0.8, speed },
        }),
      },
    );

    if (!upstream.ok || !upstream.body) {
      const detail = await upstream.text().catch(() => '');
      // Surface status without echoing upstream credentials or body content.
      const message =
        upstream.status === 401
          ? 'Voice service rejected its credentials'
          : upstream.status === 429
            ? 'Voice service rate limit reached, try again shortly'
            : `Voice synthesis failed (${upstream.status})`;
      return new Response(
        JSON.stringify({ error: message, status: upstream.status, detail: detail.slice(0, 200) }),
        { status: 502, headers: { ...corsHeaders(), 'Content-Type': 'application/json' } },
      );
    }

    return new Response(upstream.body, {
      status: 200,
      headers: {
        ...corsHeaders(),
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Voice proxy failure' }),
      { status: 500, headers: { ...corsHeaders(), 'Content-Type': 'application/json' } },
    );
  }
});

// redeploy marker: verify_jwt=false
