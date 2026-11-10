# Handoff: Timbre — Spotify Playlist Sound Tuner

## Overview
Timbre is a desktop web app. Users sign in with Spotify, open one of their playlists, and filter its tracks by how they sound (tempo, key, energy, danceability, mood, acousticness, loudness, instrumentalness) using min/max faders. Matching tracks form a new playlist that can be saved back to Spotify. Any track can be set as a "reference" (right-click) to rank the playlist by similarity to it, and each track has a "sound profile" page showing its attributes and the most similar tracks in the playlist.

Primary user: casual listeners. Language should stay plain; numbers are secondary to the visual read.

## About the Design Files
The files in this bundle are **design references created in HTML** — prototypes showing intended look and behaviour, not production code. Recreate them in the target codebase's environment (React, Vue, etc.) using its established patterns. If no codebase exists yet, a React + TypeScript SPA (e.g. Vite) with a small backend for the Spotify OAuth token exchange is a sensible default.

`Timbre Mockups.dc.html` is an exploration canvas containing several rounds. **Only two artboards are final:**
- **3a — Playlist sound view** (main screen, top-most finished round labelled "3")
- **2b — Song sound profile** (in round "2")

Rounds 1, 2a, 4 and 5 are superseded explorations; ignore them except as context. Open the file in a browser (it needs `support.js` beside it). The mock data and similarity math live in the `<script data-dc-script>` logic class (`TR`, `CH`, `sim2`, `turn3()`, `turn2()`).

## Fidelity
**High-fidelity.** Colours, type, spacing and interactions are final. Recreate pixel-accurately. Artboards are 1280px wide; build the layout fluid (min ~1100px) rather than fixed.

## ⚠ Spotify API caveat — verify before building
Spotify restricted several Web API endpoints for newly registered apps in late 2024, including **Audio Features** (`/v1/audio-features`), **Audio Analysis**, **Recommendations**, and the 30-second `preview_url` on tracks. Confirm current access for your app before relying on them. If unavailable, a third-party audio-feature source or your own analysis pipeline will be needed to supply the 8 attributes. The UI is agnostic to the source as long as each track has the values listed in *Data model*.

Endpoints that remain needed: OAuth (Authorization Code + PKCE), `GET /v1/me/playlists`, `GET /v1/playlists/{id}/tracks` (paged), `POST /v1/users/{user_id}/playlists`, `POST /v1/playlists/{id}/tracks`. Scopes: `playlist-read-private playlist-read-collaborative playlist-modify-private playlist-modify-public`.

## Data model
Per track (normalised value 0–1 drives every visual; display value shown to user):

| Channel | Source field | Normalise | Display |
|---|---|---|---|
| TEMPO | tempo (BPM) | (bpm − 60) / 120 | integer BPM |
| KEY | key + mode → Camelot (1–12, A=minor, B=major) | n / 12 | e.g. `8A`, unit label "Camelot" |
| ENERGY | energy 0–1 | as is | ×100, unit "of 100" |
| DANCE | danceability 0–1 | as is | ×100, "of 100" |
| MOOD | valence 0–1 | as is | ×100, "dark → bright" |
| ACOUSTIC | acousticness 0–1 | as is | ×100, "of 100" |
| LOUDNESS | loudness dB (≈ −20…0) | (dB + 20) / 20 | integer dB; negatives use a true minus "−" |
| INSTRUMENTAL | instrumentalness 0–1 | as is | ×100, "of 100" |

Also: title, artist(s), album art URL, duration_ms.

**Similarity** (0–100%) between reference S and track T (see `sim2` in the file):
`d = sqrt( 0.8·((bpmS−bpmT)/30)² + Σ(ΔE, ΔDance, ΔMood, ΔAcoustic, ΔInstr)² + (ΔdB/20)² + k² )`, where `k = min(camelotDistance, 3) × 0.1` and camelotDistance = circular step difference (0–6) + 0.5 if letter differs. `sim = max(0, round(100 × (1 − d)))`. Treat as a starting point; tune with real data.

## Screen 1 — Playlist sound view (artboard 3a)

### Layout (top to bottom)
Page background `#efe9df`. Content padding `24px 28px 28px`, vertical gap 18px between blocks. Page may scroll slightly; the table scrolls internally.

1. **Top bar** — height 60px, padding 0 28px, bottom border 1px `#ddd5c7`, flex row gap 20px.
   - Wordmark "TIMBRE": Archivo 800, 15px, letter-spacing .22em.
   - Playlist picker: border 1px `#cfc6b6`, radius 8px, padding 6px 12px 6px 6px; 24×24 cover (radius 4px), name (14px/500), "16 tracks" (JetBrains Mono 11px `#6d665b`), caret ▾. Opens playlist list.
   - Right: "sign out" JetBrains Mono 12px `#6d665b`.

2. **New playlist banner** — background `#1f1c18`, text `#efe9df`, radius 12px, padding 18px 20px, flex row gap 22px, centred.
   - Cover collage: first 5 matching tracks' covers, 60×60, radius 6px, overlapping by −18px, each with a 2px `#1f1c18` ring; a 6th tile `#36312b` shows "+N" (JetBrains Mono 13px `#d9d1c3`) when more than 5 match.
   - Eyebrow "NEW PLAYLIST": JetBrains Mono 11px, letter-spacing .12em, colour `oklch(0.72 0.15 50)`.
   - Title "<Source name> (tuned)": Archivo 700 24px, followed by "rename" link 13px `#8f8677` (inline-edit the name).
   - Meta: "{n} tracks · {total} min · from {source}" 13px `#b3aa9b`.
   - Right: **Save to Spotify** button — background `#efe9df`, text `#1f1c18`, padding 12px 20px, radius 10px, Archivo 600 14px; hover background `#fff`. Creates the playlist with the matching (non-excluded) tracks in current sort order.

3. **Tune section**
   - Header row: "TUNE · each tick is a song in the playlist" (JetBrains Mono 11px, .12em, `#6d665b`) left; "Reset to full playlist" right (13px `#6d665b`, underlined, offset 3px) — sets every range to the playlist's min/max.
   - 8 faders in a grid `repeat(8, minmax(0,1fr))`, gap 10px. Order: TEMPO, KEY, ENERGY, DANCE, MOOD, ACOUSTIC, LOUDNESS, INSTRUMENTAL.
   - **Fader card**: background `#e6dfd2`, radius 10px, padding 14px 8px 12px, column, centred, gap 8px.
     - Name: JetBrains Mono 10.5px, .08em, `#6d665b`.
     - Range value "{min}–{max}": Archivo 700 19px, nowrap (for negative values format "−17 to −4"). Unit below: JetBrains Mono 10px `#6d665b`.
     - Track area: 44×170px, margin 9px 0, cursor ns-resize.
       - Groove: 4px wide, centred (left 20px), radius 2px, `#d9d1c3`, full height.
       - Range band: 28px wide (left 8px), from max to min, background `oklch(0.72 0.15 50 / .28)`, 1px left/right borders `oklch(0.62 0.15 50)`.
       - Song ticks: one per track at its normalised value; 16px wide (left 14px), 1px tall. Inside range `rgba(31,28,24,.36)`, outside `rgba(31,28,24,.14)`. Ticks are hints only — non-interactive.
       - Handles: 44×18px, `#1f1c18`, centred on the value (top = value − 9px). MAX on top (radius 4px 4px 1px 1px), MIN below (radius 1px 1px 4px 4px). Label JetBrains Mono 8px, .08em, `#efe9df`.
     - Footer: "list {playlistMin}–{playlistMax}" JetBrains Mono 9.5px `#8f8677`.

4. **Track table** — border 1px `#ddd5c7`, radius 12px, overflow hidden.
   - Reference strip: padding 10px 16px, bottom border; 28×28 cover, "Reference **{title}** · {artist}" 13px; right hint "Right-click any track for options" 12px `#8f8677`. (If no reference set, default to the playlist's first track or hide Match column — decide with product.)
   - Header row: height 36px, background `#e6dfd2`, JetBrains Mono 11px `#8f8677`. Columns: `24px 34px minmax(0,1fr) 44px 40px repeat(6,96px) 48px`, gap 12px, padding 0 16px → `# · [art] · Title · BPM · Key · Energy · Dance · Mood · Acoustic · Loudness · Instrumental · Match`. Clicking a sortable header sorts descending; active header text `#1f1c18` with " ↓".
   - **Scroll body: fixed height 460px (~10 rows), `overflow-y: auto`, `overscroll-behavior: contain`.** Header stays fixed above it. Load more tracks (Spotify pages of 100) as the user nears the bottom.
   - Row: height 46px, top border 1px `#e0d8ca`, 13.5px; hover background `#e9e2d6`; reference row background `#e6dfd2`.
     - #: JetBrains Mono 11px `#8f8677`. Cover 34×34 radius 4px. Title Archivo 600 + " · artist" `#6d665b`, ellipsis.
     - BPM/Key: JetBrains Mono 12px.
     - Attribute cells: 4px bar (track `#ddd5c7`, fill `#1f1c18`, radius 2px) + value JetBrains Mono 10.5px `#6d665b` (22px wide).
     - Match: JetBrains Mono 12px 600, `oklch(0.55 0.15 50)`; "REF" on the reference row, "—" if excluded.
     - Tracks outside any range: opacity .35. Manually excluded: opacity .35 + title line-through.
   - Footer: padding 10px 16px, top border, "{n} tracks · scroll for more" JetBrains Mono 12px `#6d665b`.

5. **Right-click context menu** (on any row; suppress browser menu) — absolute at cursor, width 230px, background `#1f1c18`, text `#efe9df`, radius 10px, padding 6px, shadow `0 10px 30px rgba(31,28,24,.3)`, 13.5px.
   - Header: track title, JetBrains Mono 10.5px `#8f8677`, ellipsis.
   - Items (padding 8px 10px, radius 6px, hover `#36312b`):
     1. "● Use as reference" (dot in `oklch(0.72 0.15 50)`) — sets reference, snaps every range to reference ± tolerance (tempo ±.06, key ±.09, energy/dance ±.15, mood/acoustic ±.2, loudness ±.15, instrumental ±.2 in normalised units), sorts by Match.
     2. "View sound profile" — navigates to Screen 2.
     3. "Remove from new playlist" / "Add back to new playlist" — toggles manual exclusion.
   - Closes on any outside click or Escape.

## Screen 2 — Song sound profile (artboard 2b)
Same top bar, but left side shows "← {playlist name}" back link (14px `#6d665b`). Body grid `minmax(0,1fr) 440px`.

**Left column** (padding 28px, gap 20px):
- **Hero card** — `#1f1c18`, radius 12px, padding 24px, row gap 24px. Album art 180×180 radius 8px. Eyebrow "SOUND PROFILE" (orange, mono 11px). Title Archivo 800 42px, −.02em, line-height 1.05. Artist 15px `#b3aa9b`. Plain-language summary 16px/1.45 `#e6dfd2`, max 520px (generated from attribute buckets — see `DESC` and `summary2` in the file). Bottom row: BPM (30px/700) with "BPM · {Slow|Mid-tempo|Upbeat|Fast}" mono caption, Camelot key (30px/700) with key name caption, and right-aligned "▶ Play preview" pill (`#efe9df` bg, `#1f1c18` text, 13px/600, radius 999px) — plays a 30s clip if available (see API caveat; hide if no preview source).
- **How it sounds** — `#e6dfd2`, radius 12px, padding 22px 24px, gap 18px. Eyebrow "HOW IT SOUNDS". Six read-only rows (Energy, Danceability, Mood, Acousticness, Loudness, Instrumental): grid `130px minmax(0,1fr) 56px`, gap 16px. Label Archivo 600 14px. Bar: 10px tall, radius 5px, track `#d9d1c3`, fill `#1f1c18` (deliberately **not** slider-like: no handle, not orange). Under the bar, end labels (e.g. "Calm"/"Intense", "Dark"/"Bright", "Electronic"/"Acoustic", "Quiet"/"Loud", "Vocals"/"Instrumental") mono 10px `#8f8677`. Value right-aligned mono 12px.

**Right column** (left border 1px `#ddd5c7`, padding 28px, gap 14px):
- Header "SOUNDS LIKE THIS" (mono 12px .14em) + "{n} close matches" (≥75%) 13px `#6d665b`.
- 7 most similar tracks: title 14.5px/600, "artist · BPM · key" 12px; right: % (mono 12px 600) over a 90×4px bar filled `oklch(0.62 0.15 50)`. Below, up to 3 reason chips (mono 10px, border `#cfc6b6`, radius 999px): "Same key"/"Harmonic key", "Same tempo"/"±N BPM", "Similar energy", "Same mood", "Same texture" (thresholds in `turn2()`). Click → that track's profile.
- Bottom: single **black** button "Tune the playlist with this as reference" — `#1f1c18` bg, `#efe9df` text, radius 10px, padding 14px, Archivo 600 14px, hover `#36312b`. Returns to Screen 1 with this track as reference (same behaviour as context-menu "Use as reference").

## Interactions & Behaviour
- **Fader drag**: pointerdown anywhere on the 44×170 track picks the nearer handle (min or max) and drags it vertically; value = 1 − (y / height), clamped 0–1; min ≤ max enforced. Use pointer capture; `touch-action: none`. Updates filter live (no debounce needed for ≤ a few hundred tracks).
- **Filtering**: a track passes when every channel's normalised value is within [min, max] (± .005 epsilon) and it isn't manually excluded. Passing count drives banner meta, cover collage and table opacity.
- **Default state** on opening a playlist: every range = playlist min/max (all tracks pass).
- **Sort**: by Match (default once a reference exists) or any attribute column, descending.
- **Save to Spotify**: create private playlist "{name} (tuned)", add passing tracks in table order; show success state with link to open in Spotify (not designed — keep in the dark-banner style).
- Transitions: none specified; keep hover colour changes instant or ≤120ms ease-out.

## State
- `auth` (Spotify tokens, user id)
- `playlists`, `activePlaylistId`, `tracks[]` (with features, normalised values)
- `ranges: Record<channel, {lo, hi}>` (normalised)
- `referenceTrackId | null`
- `sortKey` ('match' | channel)
- `excluded: Set<trackId>`
- `newPlaylistName`
- `contextMenu: {x, y, trackId} | null`
- Derived: playlist extents per channel, passing tracks, similarity per track, total duration.

## Design Tokens
Colours
- Paper `#efe9df` (page) · Panel `#e6dfd2` · Hover `#e9e2d6`
- Ink `#1f1c18` · Ink-raised `#2c2823` / `#36312b`
- Lines `#ddd5c7`, `#e0d8ca`, `#cfc6b6` · Groove `#d9d1c3` · Bar track `#ddd5c7`
- Muted text `#6d665b`, `#8f8677` · On-dark muted `#b3aa9b`, `#d9d1c3`, `#e6dfd2`
- Accent orange: `oklch(0.72 0.15 50)` (≈ `#f08a3e`, eyebrows on dark), `oklch(0.62 0.15 50)` (≈ `#cf6a1f`, borders/bars), `oklch(0.55 0.15 50)` (≈ `#b5580f`, match text), band fill `oklch(0.72 0.15 50 / .28)`
- Orange is accent only: ranges, eyebrows, match %. Primary buttons are ink or paper, never orange.

Typography
- Archivo (400/500/600/700/800) — UI and headings
- JetBrains Mono (400/600) — labels, numbers, units, eyebrows
- Scale: 42 / 30 / 24 / 22 / 19 / 16 / 15 / 14.5 / 14 / 13.5 / 13 / 12 / 11 / 10.5 / 10 / 9.5 / 8
- Eyebrows: mono 11–12px uppercase, letter-spacing .12–.14em

Radii: 1 (handle inner corners), 2, 4, 5, 6, 8, 10, 12, 999 (pills)
Spacing: 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28
Shadow: context menu only `0 10px 30px rgba(31,28,24,.3)`

## Assets
No image assets. Album/playlist covers in the mock are gradient placeholders; use Spotify image URLs. Fonts from Google Fonts (Archivo, JetBrains Mono). No icon set; glyphs used are ▾ ▶ ● ← ↓.

## Files
- `Timbre Mockups.dc.html` — design canvas; final artboards **3a** and **2b**. Logic class contains mock data (`TR`), channel definitions (`CH`), similarity (`sim2`), descriptors (`DESC`), and screen logic (`turn3` for 3a, `turn2` for 2b).
- `support.js` — runtime needed to open the HTML file locally. Not for production.
