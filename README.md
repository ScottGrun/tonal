# TONAL

A Spotify playlist sound tuner. Sign in with Spotify, open one of your playlists, narrow it down by how the tracks sound and what genre they are, and save the result as a new playlist. Your original playlist is never changed.

> **Why there's no public hosted version.** Spotify's recent Web API changes make it impractical to open a hosted app like this to everyone. New apps start in Development Mode, where only a small allowlist of users the owner adds by hand can sign in, and Spotify now only grants wider access to established businesses. So the live site below only works for allowlisted accounts.
>
> **But you can run it yourself.** Clone the repo, create your own free Spotify developer app, put its client ID in `.env`, and it works for your account in a few minutes. See [Running it yourself](#running-it-yourself).

Live (allowlisted accounts only): https://tonal.scottgrunerud.com

![TONAL tune screen](docs/screenshot.png)

## Features

- **Sound faders.** Eight dual-handle faders (tempo, key, energy, dance, mood, acoustic, loudness, instrumental). Each tick on a fader is a song in the playlist; drag the caps to keep only the tracks inside the range.
- **Genre filter.** A second tab groups the playlist's genres into families, with search. Build a recipe: keep tracks tagged with any or all of some genres, and drop tracks tagged with others. A track must pass both the faders and the genre recipe.
- **Fit to genre.** After changing the genre recipe, switching back to the faders snaps them to the range of the remaining songs.
- **Reference track.** Right-click a track and use it as a reference: tracks are ranked by similarity (0-100) and the faders jump to the range of its closest matches.
- **Track table.** Virtualised, sortable, searchable. In genre mode the sound columns are replaced by each track's genres.
- **Playback.** Full-track playback in the browser with previous/next and autoplay through the table as shown (Spotify Premium only).
- **Visualizer.** A VIZ tab swaps the faders for a glowing amber screen: a 32-band LED spectrum analyzer or a zooming tunnel, timed to the playing track's tempo and energy.
- **Liked Songs.** A small plus in the player saves the playing track to your Liked Songs.
- **Track profile.** A per-track page with its sound profile.
- **Save.** Writes the matching tracks to a new private playlist on your account.
- Light and dark themes.

## How it works

TONAL is a static single-page app. There is no application backend and no database; everything runs in the browser, and the only server code is a small proxy for one API that lacks CORS.

### Sign-in

Spotify **Authorization Code with PKCE**, done entirely in the browser. There is no client secret. Tokens are kept in the browser's `localStorage` and refreshed when they expire; TONAL never sees your password.

Scopes requested: `playlist-read-private`, `playlist-read-collaborative`, `playlist-modify-private`, `playlist-modify-public` (read your playlists, save the new one), and `streaming`, `user-read-email`, `user-read-private`, `user-modify-playback-state` (in-browser playback), and `user-library-read`, `user-library-modify` (the save-to-Liked-Songs button).

The Spotify app behind the live site is in Spotify's Development Mode, so only accounts the owner has added to its allowlist can sign in. To use it yourself, run your own copy with your own Spotify app (see below).

### Data sources

| Data | Source | Notes |
|---|---|---|
| Playlists, tracks, saving, playback | [Spotify Web API](https://developer.spotify.com/documentation/web-api) and Web Playback SDK | Called directly from the browser with the user's token |
| Audio features (tempo, key, energy, ...) | [ReccoBeats](https://reccobeats.com) `GET /v1/audio-features` | No key. Spotify's own audio-features endpoint is not available to new apps |
| Audio features for tracks ReccoBeats lacks | [Deezer](https://developers.deezer.com/api) 30-second preview, analysed by ReccoBeats `POST /v1/analysis/audio-features` | Matched by ISRC, else a strict title/artist/duration search. No key or mode from analysis; tempo is less reliable. Paced to stay under rate limits, and skippable |
| Genres | Spotify artist genres (`GET /v1/artists`) | Genres belong to artists, so a track inherits its artists' genres. Some artists have none |

Genre families (Rock, House, Hip Hop, ...) are a curated keyword map in `src/domain/genres.ts`, not something Spotify provides.

### Caching

Audio features and artist genres are cached in the browser's IndexedDB, so a playlist loads quickly the second time. Genres are kept for 30 days (7 days when an artist had none); tracks with no feature data anywhere are remembered for 7 days.

### The proxy

Deezer's API does not send CORS headers, so two read-only routes are proxied by a Cloudflare Pages Function with a strict allowlist: `GET /api/deezer/isrc/<ISRC>` and `GET /api/deezer/search`. Everything else (Spotify, ReccoBeats, Deezer preview audio) is called straight from the browser.

## Running it yourself

Requirements: Node 20+, a Spotify account, and a Spotify developer app.

1. Create an app at https://developer.spotify.com/dashboard. Add `http://127.0.0.1:5173/callback` as a redirect URI and enable the Web API and Web Playback SDK. Add your own Spotify account under the app's users.
2. Copy `.env.example` to `.env` and set `VITE_SPOTIFY_CLIENT_ID` to the app's client ID.
3. Install and run:

```sh
npm install
npm run dev
```

Open http://127.0.0.1:5173 (Spotify rejects `localhost` as a redirect host).

To look at the main screen without signing in, open `/dev/mock?n=300&player=1` on the dev server. It renders the real UI on generated data and is left out of production builds.

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on `127.0.0.1:5173` (includes the Deezer proxy) |
| `npm run build` | Typecheck and production build to `dist/` |
| `npx vitest run` | Unit tests for the pure logic |
| `npm run deploy` | Build and deploy to Cloudflare Pages (needs `npx wrangler login` once) |

For a deployed copy, add `https://<your-domain>/callback` as a redirect URI on your Spotify app.

## Project layout

```
src/domain/    pure logic: normalising features, similarity, filters, genre families (unit tested)
src/spotify/   PKCE auth and the Spotify Web API client
src/features/  audio-feature loading: ReccoBeats, Deezer gap-fill, IndexedDB cache
src/genres/    artist-genre loading and cache
src/player/    Web Playback SDK wrapper and player state
src/state/     Zustand store tying it together
src/ui/        React components and CSS Modules
src/dev/       mock data page (dev only)
functions/     Cloudflare Pages Function: the Deezer proxy
docs/design/   design handoffs the UI was built from
```

Stack: Vite, React 19, TypeScript, Zustand, TanStack Virtual, CSS Modules. `CLAUDE.md` has the module contracts and design decisions in more detail.

## Notes

This is a hobby project, built with AI coding agents. It is not affiliated with Spotify, ReccoBeats or Deezer, and depends on their APIs staying available.
