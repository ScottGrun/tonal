# Timbre — Sound / Genre panel handoff (from mockup 15a)

Scope: the tabbed filter panel that sits above the track table. Two tabs: **SOUND** (the 8 dual-handle faders, spec'd separately in `design_handoff_timbre_fader/`) and **GENRE** (the genre composer, spec'd here). No walnut frame and no FIT counter — the host screen owns those.

Reference build: `Timbre Genre Panel.dc.html` — interactive, uses a sample library of 240 tracks / 125 genres.

## Panel
- 1224px wide, bg `#efe9df`, radius 10px, padding 22px 26px 26px, column gap 14px.
- Fonts: Archivo (UI text), JetBrains Mono (labels, counts, readouts). Google Fonts.

## Tabs (top-left)
- Tray: padding 5px, radius 8px, bg `#e3dccf`, shadow `inset 0 2px 4px rgba(60,40,20,.2), 0 1px 0 #fff`, gap 6px.
- Key: padding 9px 18px, radius 5px, JetBrains Mono 11px / .16em. 6px LED dot left of the label.
  - Idle: bg `linear-gradient(180deg,#fbf8f2,#ddd5c7)`, shadow `inset 0 1px 0 #fff, 0 2px 3px rgba(60,40,20,.3)`, LED `#bcb2a0`.
  - Active (latched): bg `linear-gradient(180deg,#e3dccf,#ece6db)`, shadow `inset 0 2px 4px rgba(60,40,20,.32)`, translateY(1px), LED `oklch(0.8 0.16 62)` + glow `0 0 6px oklch(0.75 0.18 55)`.
- Default tab: GENRE (prototype) — product decision.

## GENRE tab layout
Grid `200px | 1fr | 340px`, gap 20px, height 400px.

### 1. Family column (flat, page style)
- Box: radius 12px, `inset 0 0 0 1px #ddd5c7`. Header 34px, bg `#e6dfd2`, "FAMILY" Mono 11px `#6d665b`.
- Rows 38px, border-top `#e0d8ca`, Archivo 14px; right side shows genre count (Mono 11px) and a small orange dot `oklch(0.62 0.16 50)` if any genre from that family is in the recipe.
- Selected row: bg `#1f1c18`, text `#efe9df`, count `#b9af9c`.
- Families are derived from genre names by keyword in the prototype — **production should use a curated genre→family map.**

### 2. Genre list (flat, page style)
- Search: 38px, radius 8px, bg `#f6f2ea`, `inset 0 0 0 1px #ddd5c7`, "⌕" icon, placeholder "Search genres, e.g. punk". Search spans **all** families; clearing it returns to the selected family.
- Sort links (right of search): MOST TRACKS (default) · A–Z. Mono 10.5px; active `#1f1c18` underlined, idle `#8f8677`.
- List head: family name or `RESULTS FOR "…"`, Mono 11px `#6d665b`.
- List box: radius 12px, `inset 0 0 0 1px #ddd5c7`, scrolls internally.
- Row: 40px, grid `1fr 40px 28px`: genre name (Archivo 14px, ellipsis) · track count (Mono 12px, right) · add button.
  - Add button 26×26 radius 6px. Idle "+" with `inset 0 0 0 1px #cfc6b6`. In recipe: "✓", bg `#1f1c18`, text `#efe9df`, row bg `#e9e2d6`. Clicking ✓ removes it.
  - Hover row bg `#e9e2d6`.
- Only genres with ≥1 track in the playlist are listed. Empty state: "No genres in this playlist match."

### 3. Recipe (smoked glass)
- Box: radius 8px, padding 14px, bg `linear-gradient(180deg,#1a1512,#0d0a08)`, shadow `inset 0 2px 4px rgba(0,0,0,.9), 0 1px 0 #fff`, text `#e8e2d6`.
- Amber text `oklch(0.8 0.16 62)` + `text-shadow 0 0 6px oklch(0.72 0.18 55 / .8)`; dim amber `oklch(0.64 0.11 58)`; red `oklch(0.68 0.18 30)` + `0 0 6px oklch(0.6 0.2 28 / .7)`.
- **KEEP bin** — heading: "KEEP" (amber) "tracks tagged with" [ANY ▾] "of". The ANY/ALL pill toggles on click (well: bg `#2a2420`, `inset 0 1px 3px rgba(0,0,0,.7)`, radius 5px).
- **DROP bin** — heading: "DROP" (red) "tracks tagged with any of".
- Item row 40px, radius 5px: name (Archivo 14.5px/600) · count "N trk" (Mono 10px dim) · move button (`↓ DROP` / `↑ KEEP`, Mono 9.5px in a well) · "×" remove.
  - Keep row: bg `rgba(255,170,60,.07)`, ring `rgba(255,170,60,.16)`. Drop row: bg `rgba(255,90,60,.06)`, ring `rgba(255,90,60,.18)`, name `#a89c8a`.
- Empty states (dashed-feel ring, 40px): KEEP "any genre · add from the list"; DROP "nothing dropped · use ↓ DROP".
- Footer (border-top `rgba(255,170,60,.14)`): "{n} TRACKS MATCH" amber Mono 12px · CLEAR key (cream key style).

## Logic
- New genres from the list are added to KEEP.
- A track passes the genre filter when: KEEP is empty **or** (ANY → it has at least one KEEP genre; ALL → it has every KEEP genre) **and** it has none of the DROP genres.
- The host's overall track count = tracks passing SOUND **and** GENRE.
- Filter state is per tab and persists when switching tabs.

## SOUND tab
Identical to `design_handoff_timbre_fader/README.md` (8 faders in an 8-column grid, gap 8px).

## Data notes
- Spotify assigns genres to **artists**, not tracks; a track inherits its artists' genres. Expect hundreds of distinct genres in larger libraries — hence search + families.
- Spotify restricted audio-features for new apps in late 2024 — confirm a data source for the SOUND tab before building.
