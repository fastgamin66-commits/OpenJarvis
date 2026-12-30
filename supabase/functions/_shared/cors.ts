// Shared CORS headers for JARVIS edge functions. Supabase client compat
// requires this exact header set on every response, including preflight.

export function corsHeaders(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
    'Access-Control-Expose-Headers': 'Content-Type',
  };
}
