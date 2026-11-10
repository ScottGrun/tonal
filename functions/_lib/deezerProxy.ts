// Strict allowlist proxy for the Deezer public API (which sends no CORS headers).
// Shared by the Cloudflare Pages Function and the Vite dev middleware so both behave identically.
//
//   GET /api/deezer/isrc/<ISRC>          -> https://api.deezer.com/track/isrc:<ISRC>
//   GET /api/deezer/search?q=..&limit=N  -> https://api.deezer.com/search?q=..&limit=N
//
// Preview MP3s are served by Deezer's CDN with `Access-Control-Allow-Origin: *`, so they are
// fetched directly by the browser and need no proxy.

const ISRC_RE = /^\/api\/deezer\/isrc\/([A-Z0-9]{12})$/;
const SEARCH_PATH = '/api/deezer/search';
const MAX_QUERY = 200;

function reject(): Response {
  return new Response('Bad request', { status: 400, headers: { 'Cache-Control': 'no-store' } });
}

/** Resolve an allowlisted request to its upstream URL, or null to reject. */
export function resolveUpstream(method: string, pathname: string, params: URLSearchParams): string | null {
  if (method !== 'GET') return null;
  const isrc = ISRC_RE.exec(pathname);
  if (isrc) {
    if ([...params.keys()].length) return null;
    return `https://api.deezer.com/track/isrc:${isrc[1]}`;
  }
  if (pathname === SEARCH_PATH) {
    for (const k of params.keys()) if (k !== 'q' && k !== 'limit') return null;
    const q = params.get('q');
    if (!q || q.length > MAX_QUERY) return null;
    const limit = Number(params.get('limit') ?? '10');
    if (!Number.isInteger(limit) || limit < 1 || limit > 25) return null;
    const u = new URL('https://api.deezer.com/search');
    u.searchParams.set('q', q);
    u.searchParams.set('limit', String(limit));
    return u.toString();
  }
  return null;
}

export async function handleDeezerProxy(method: string, pathname: string, params: URLSearchParams): Promise<Response> {
  const upstream = resolveUpstream(method, pathname, params);
  if (!upstream) return reject();
  let res: Response;
  try {
    res = await fetch(upstream, { headers: { Accept: 'application/json' } });
  } catch {
    return new Response('Upstream unreachable', { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
  const body = await res.text();
  // Deezer reports quota errors as HTTP 200 with an `error` body; never cache those.
  const ok = res.ok && !body.startsWith('{"error"');
  return new Response(body, {
    status: res.status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      // Preview URLs inside the payload expire after ~15 minutes, so cache briefly.
      'Cache-Control': ok ? 'public, max-age=300, s-maxage=300' : 'no-store',
    },
  });
}
