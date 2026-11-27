const AUTH_URL = 'https://accounts.spotify.com/authorize';
const TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SCOPES =
  'playlist-read-private playlist-read-collaborative playlist-modify-private playlist-modify-public ' +
  'streaming user-read-email user-read-private user-modify-playback-state ' +
  'user-library-read user-library-modify';
const PLAYBACK_SCOPES = ['streaming', 'user-modify-playback-state'];

const K_TOKENS = 'tonal.tokens';
const K_VERIFIER = 'tonal.pkce.verifier';
const K_STATE = 'tonal.pkce.state';
const K_USED = 'tonal.pkce.usedCode';

interface Tokens {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: number; // epoch ms
  scope?: string; // space-separated scopes granted by the token endpoint
}

const clientId = () => import.meta.env.VITE_SPOTIFY_CLIENT_ID;
const redirectUri = () => `${location.origin}/callback`;

function b64url(bytes: Uint8Array): string {
  let s = '';
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function randomString(len = 64): string {
  return b64url(crypto.getRandomValues(new Uint8Array(len))).slice(0, len);
}

function readTokens(): Tokens | null {
  try {
    const raw = localStorage.getItem(K_TOKENS);
    return raw ? (JSON.parse(raw) as Tokens) : null;
  } catch {
    return null;
  }
}

function storeTokenResponse(
  j: { access_token: string; refresh_token?: string; expires_in: number; scope?: string },
  prevRefresh: string | null,
  prevScope?: string,
): void {
  const t: Tokens = {
    accessToken: j.access_token,
    refreshToken: j.refresh_token ?? prevRefresh,
    expiresAt: Date.now() + j.expires_in * 1000,
    scope: j.scope ?? prevScope,
  };
  localStorage.setItem(K_TOKENS, JSON.stringify(t));
}

function postToken(body: Record<string, string>) {
  return fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId(), ...body }),
  });
}

export async function login(): Promise<void> {
  const verifier = randomString(96);
  const state = randomString(24);
  const challenge = b64url(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))),
  );
  sessionStorage.setItem(K_VERIFIER, verifier);
  sessionStorage.setItem(K_STATE, state);
  sessionStorage.removeItem(K_USED);
  const params = new URLSearchParams({
    client_id: clientId(),
    response_type: 'code',
    redirect_uri: redirectUri(),
    scope: SCOPES,
    state,
    code_challenge_method: 'S256',
    code_challenge: challenge,
  });
  location.assign(`${AUTH_URL}?${params}`);
}

let callbackPromise: Promise<void> | null = null;

/** Safe to call twice: repeat calls share one exchange and never reuse a code. */
export function handleCallback(): Promise<void> {
  if (!callbackPromise) callbackPromise = doCallback();
  return callbackPromise;
}

async function doCallback(): Promise<void> {
  const q = new URLSearchParams(location.search);
  const code = q.get('code');
  const error = q.get('error');
  if (error) throw new Error(`Spotify authorization failed: ${error}`);
  if (!code) {
    if (isLoggedIn()) return;
    throw new Error('Missing authorization code');
  }
  if (sessionStorage.getItem(K_USED) === code) return; // already exchanged
  const state = q.get('state');
  const expected = sessionStorage.getItem(K_STATE);
  const verifier = sessionStorage.getItem(K_VERIFIER);
  if (!state || !expected || state !== expected) throw new Error('OAuth state mismatch');
  if (!verifier) throw new Error('Missing PKCE verifier');
  sessionStorage.setItem(K_USED, code);

  const res = await postToken({
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri(),
    code_verifier: verifier,
  });
  if (!res.ok) throw new Error(`Token exchange failed (${res.status})`);
  storeTokenResponse(await res.json(), null);
  sessionStorage.removeItem(K_VERIFIER);
  sessionStorage.removeItem(K_STATE);
}

let refreshing: Promise<string | null> | null = null;

/** Forces a refresh; concurrent callers share one in-flight request. */
export function refreshAccessToken(): Promise<string | null> {
  if (!refreshing) {
    refreshing = doRefresh().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

async function doRefresh(): Promise<string | null> {
  const t = readTokens();
  if (!t?.refreshToken) {
    logout();
    return null;
  }
  try {
    const res = await postToken({ grant_type: 'refresh_token', refresh_token: t.refreshToken });
    if (!res.ok) throw new Error(String(res.status));
    const j = await res.json();
    storeTokenResponse(j, t.refreshToken, t.scope);
    return j.access_token as string;
  } catch {
    logout();
    return null;
  }
}

export async function getAccessToken(): Promise<string | null> {
  const t = readTokens();
  if (!t) return null;
  if (t.expiresAt - Date.now() > 60_000) return t.accessToken;
  return refreshAccessToken();
}

export function isLoggedIn(): boolean {
  return readTokens() !== null;
}

/** True when the stored session was granted the scopes needed for in-browser playback. */
export function hasLibraryScopes(): boolean {
  const granted = new Set((readTokens()?.scope ?? '').split(/\s+/));
  return granted.has('user-library-read') && granted.has('user-library-modify');
}

export function hasPlaybackScopes(): boolean {
  const granted = new Set((readTokens()?.scope ?? '').split(/\s+/));
  return PLAYBACK_SCOPES.every((sc) => granted.has(sc));
}

export function logout(): void {
  localStorage.removeItem(K_TOKENS);
  sessionStorage.removeItem(K_VERIFIER);
  sessionStorage.removeItem(K_STATE);
}
