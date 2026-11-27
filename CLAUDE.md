# TONAL

Spotify playlist sound tuner. Sign in with Spotify, open a playlist, filter tracks by audio features with min/max faders, rank by similarity to a reference track, save the result as a new playlist. Hobby project, fully agent-built.

The design spec is `docs/design/README.md` (authoritative, pixel-exact). The design calls the app "Timbre"; the product name is **TONAL** everywhere in UI and code. `docs/design/Timbre Mockups.dc.html` is the mockup (final artboards 3a and 2b only); it is large, so grep it for specifics rather than reading it whole.

## Stack
Vite + React 19 + TypeScript SPA, no backend. Zustand, TanStack Virtual, react-router-dom, idb-keyval, CSS Modules + CSS variables (no Tailwind, no UI kit), Vitest for pure logic. npm.

## Layout and ownership
- `src/domain/` pure functions, no React, no I/O, unit tested. `types.ts` is the shared contract.
- `src/spotify/` PKCE auth + Web API client. Only place that calls `fetch` on Spotify.
- `src/features/` audio-feature source behind `FeatureProvider`, with IndexedDB cache.
- `src/genres/` artist-genre source (`getGenres`) with IndexedDB cache; calls `spotify/api.ts` only.
- `src/player/` Web Playback SDK wrapper + its own Zustand store (`usePlayer`), separate from `state/store.ts`. SDK typings in `spotify-sdk.d.ts`.
- `src/state/store.ts` Zustand store; composes spotify + features + domain.
- `src/ui/` React components and CSS Modules.

## Module contract
```ts
// spotify/auth.ts
login(): Promise<void>            // redirects to Spotify (Authorization Code + PKCE)
handleCallback(): Promise<void>   // on /callback: exchanges code, stores tokens
getAccessToken(): Promise<string | null> // refreshes when expired
isLoggedIn(): boolean
logout(): void

// spotify/api.ts  (all handle 401 -> refresh once, 429 -> Retry-After)
getMe(): Promise<{ id: string; displayName: string }>
getAllPlaylists(): Promise<PlaylistSummary[]>
getAllPlaylistTracks(playlistId: string, onProgress?: (done: number, total: number) => void): Promise<RawTrack[]>
  // every page; skips local files, episodes, null tracks; keeps playlist order; dedupes nothing
createPlaylist(name: string, uris: string[]): Promise<{ id: string; url: string }> // private, adds in chunks of 100

// features/index.ts
getFeatures(tracks: RawTrack[], opts?: { onProgress?: (p: LoadProgress) => void; signal?: AbortSignal }): Promise<Map<string, AudioFeatures>>
  // phase 1: cache (IndexedDB) then catalogue in batches; phase 2: gap-fill misses (features/gapFill.ts); still-missing ids are absent

// spotify/api.ts (genres)
getArtistGenres(ids: string[], onProgress?, signal?): Promise<Map<string, string[]>> // batch /artists?ids= (50), falls back to per-artist on 403/404/410

// genres/index.ts
getGenres(tracks: RawTrack[], opts?: { onProgress?: (p: LoadProgress) => void; signal?: AbortSignal }): Promise<Map<string, string[]>>
  // keyed by artist id; never rejects (failure => tracks just have no genres)

// domain
attachGenres(tracks: Track[], raw: RawTrack[], byArtist: Map<string, string[]>): Track[]
familyOf(genre: string): string                   // one of GENRE_FAMILIES, "Other" if unmatched
genreIndex(tracks: Track[]): GenreStat[]          // {name, family, count}, count desc
passesGenre(t: Track, f: GenreFilter): boolean    // (keep empty OR any/all keep) AND no drop genre
normalize(f: AudioFeatures): Record<Channel, number>
toCamelot(key: number, mode: number): Camelot | null
attachFeatures(raw: RawTrack[], features: Map<string, AudioFeatures>): Track[]
similarity(a: Track, b: Track): number            // 0-100, spec formula
extents(tracks: Track[]): Ranges                   // playlist min/max per channel
passes(t: Track, ranges: Ranges, excluded: Set<string>): boolean // tracks without features never pass
rangesFromSimilar(ref: Track, tracks: Track[]): Ranges // min/max over ref + close matches (>=75, else top 7)
partitionByPassing(sorted: Track[], passing: Set<string>): Track[] // passing first, then failing, featureless last
```

## Decisions
- Audio features come from ReccoBeats (`GET https://api.reccobeats.com/v1/audio-features?ids=<spotify ids>`, max 40 ids, no key, CORS open so no proxy; results matched to Spotify ids via `href`). Spotify `/audio-features` is unavailable to this app; `spotifyProvider.ts` is kept but unused. Cache namespace `tonal:af:v2`.
- Whole playlist and all features are loaded before the table is shown (progress UI), so sort and fader ticks are accurate. Table is virtualised.
- No reference track set: Match column hidden.
- Playback: Spotify Web Playback SDK (full tracks, Premium only), script lazy-loaded on first play. Scopes: playlist read/modify plus `streaming user-read-email user-read-private user-modify-playback-state` and `user-library-read user-library-modify` (the now-playing bar's save-to-Liked-Songs button; sessions without them get a sign-in-again prompt on that button); granted scope is stored with the tokens, and sessions lacking playback scopes are asked to sign in again. Tracks start via `PUT /me/player/play?device_id=`. The queue is the table as shown (sorted, search-filtered), supplied to the player via `setQueueProvider` (player/ never imports state/). Previous/Next buttons in the now-playing bar (Previous restarts the track if >3s in); a track ending naturally autoplays the next in the queue (once per end), stopping at the last. If the current track isn't in the queue, Next starts the first queue track. The table search box (`searchQuery` in the store) is a view filter only; it does not affect faders or saving.
- Env: `VITE_SPOTIFY_CLIENT_ID`. Redirect URI is `${location.origin}/callback`; dev server runs on `http://127.0.0.1:5173` (Spotify rejects `localhost`).
- Deploy target: Cloudflare Pages (static).

- Gap-fill: tracks the ReccoBeats catalogue lacks get a Deezer 30s preview (ISRC from Spotify, else plain artist+title search with strict normalised title/artist/duration match), POSTed (multipart field `audioFile`) to ReccoBeats `/v1/analysis/audio-features`. Analysis has no key/mode (stored as key -1, mode 0); tempo is less reliable (octave errors). Paced ~1 req/1.5 s to stay under ReccoBeats' limit (~15 req/20 s, then 429 "retry after N seconds"). Results cached like catalogue (`source: 'analysis'`); definitive misses cached 7 days (`tonal:gapmiss:v1:`); transient failures never cached. Load UI phase `analysis` has "Skip the rest" (AbortSignal).
- Proxy: only Deezer's API lacks CORS. `GET /api/deezer/isrc/<ISRC>` and `GET /api/deezer/search?q=&limit=`, strict allowlist; logic in `functions/_lib/deezerProxy.ts`, served by `functions/api/deezer/[[path]].ts` (Cloudflare Pages) and a Vite dev plugin. Preview MP3s (dzcdn.net, ACAO *) and ReccoBeats analysis are called directly from the browser.
- Genres: Spotify artist `genres` (lowercase strings; many artists have none). `/artists?ids=` batch of 50, with automatic per-artist fallback (concurrency 4, remembered for the session) if the batch endpoint returns 403/404/410. Cache `tonal:genre:v1:<artistId>` = `{genres, at}`; 30 day TTL, 7 days when empty. A track's genres are the deduped union over its artists. Genre failures never fail a playlist load. Filter: `genreFilter {keep, drop, mode}` in the store; a track passes when (keep empty OR any/all keep genres) AND no drop genre, and must also pass the sound faders. Families (`GENRE_FAMILIES`) are a curated first-match keyword map in `domain/genres.ts`, not Spotify data.

- Visualizer: VIZ is a third `filterTab`; `src/ui/viz/Visualizer.tsx` replaces the fader bank in place (faders stay mounted, hidden, so the size never jumps). Modes BARS / TUNNEL (localStorage `tonal:viz-mode`), CSS animations timed from the track's tempo, phase-locked to playback position, seeded per track, scaled by energy. Designs: the Analyzer and Tunnel artboards on the Claude Design canvas. Refine treats VIZ like SOUND.
- Filter panel: `TuneSection` is a SOUND / GENRE tab tray (default SOUND; tab is local UI state, both filters live in the store). Genre UI is `src/ui/GenrePanel.tsx` per `docs/design/genre/README.md`, with two product overrides: no cream panel box (sits on the page background like the faders), and a dark-theme variant via local custom properties.

## Commands
`npm run dev` · `npm run build` (typecheck + build) · `npx vitest run` · `npm run deploy` (build + `wrangler pages deploy` to Cloudflare Pages project `scotts-projects-tonal`, served at https://tonal.scottgrunerud.com (custom domain) and https://scotts-projects-tonal.pages.dev, production branch `main`; uploads `functions/` too; needs `wrangler login` once and `.env` for `VITE_SPOTIFY_CLIENT_ID`)
· dev mock UI (no auth/network): `/dev/mock?n=300&player=1`
