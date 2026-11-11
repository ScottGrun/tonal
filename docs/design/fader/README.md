# Timbre — Fader handoff (from mockup 10a)

Scope: the eight-channel dual-handle fader bank only — no header, FIT count or RESET button. Reference build: `Timbre Fader.dc.html` (open in a browser; it's interactive and uses sample data). Source mockup: `Timbre Mockups.dc.html` → 10a.

## Layout
- Bank: 8 channel strips, `grid-template-columns: repeat(8, minmax(0,1fr))`, gap 8px.
- Host panel: cream `#efe9df` with walnut side cheeks (`#5a3a24` / `#7a5034` highlight), radius 10px.

## Channel strip (top → bottom, gap 10px)
1. **Name**: JetBrains Mono 10px, letter-spacing .12em, `#4a443c`. TEMPO, KEY, ENERGY, DANCE, MOOD, ACOUSTIC, LOUDNESS, INSTR.
2. **Readout** (glass): max-width 120px, padding 7px 4px, radius 4px, bg `linear-gradient(180deg,#1a1512,#0d0a08)`, shadow `inset 0 2px 4px rgba(0,0,0,.9), 0 1px 0 #fff`. Text JetBrains Mono 14px/700, `oklch(0.8 0.16 62)`, `text-shadow: 0 0 6px oklch(0.72 0.18 55 / .8)`. Shows `lo–hi`; if either value is negative show `lo to hi` with a true minus (−). No units.
3. **High word**: JetBrains Mono 9px, `#6d665b`.
4. **Fader track**: 96 × 240px, margin 4px 0 (details below).
5. **Low word**: same style as high word.

Strip bg `linear-gradient(180deg,#f3eee5,#e3dccf)`, radius 8px, padding 12px 6px, shadow `inset 0 1px 0 #fff, 0 1px 2px rgba(60,40,20,.2)`.

### Range words
| Channel | Bottom (low) | Top (high) | Readout range |
|---|---|---|---|
| Tempo | Slow | Fast | 60–180 BPM |
| Key | A♭m | D♭m | Camelot 1–12 |
| Energy | Calm | Intense | 0–100 |
| Dance | Loose | Danceable | 0–100 |
| Mood (valence) | Dark | Bright | 0–100 |
| Acoustic | Electronic | Acoustic | 0–100 |
| Loudness | Quiet | Loud | −20–0 dB |
| Instrumental | Vocal | Instrumental | 0–100 |

## Fader track (positions from the track's left edge; value 0 = bottom, 1 = top)
- **Printed scale**: 11 ticks at 10% steps, right edge at x=34px. Major (0, 5, 10) 12px wide with labels, minor 7px. 1px `#6d665b`; labels JetBrains Mono 8px at x=2px, vertically centred.
- **Song ticks**: one per playlist track at its value. x=62px, 8×1px, `#1f1c18`, opacity .85 when inside the range, .3 outside.
- **Slot**: x=42px, 10px wide, extends 6px past top and bottom, radius 5px, `#3a342c`, shadow `inset 0 2px 4px rgba(0,0,0,.7), 0 1px 0 #fff`.
- **Range fill**: x=45px, 4px wide, radius 2px, `oklch(0.68 0.16 50)`, from `lo` to `hi`. No glow.
- **Caps (×2, identical)**: x=23px, 48 × 24px, radius 4px, bg `linear-gradient(180deg,#3a3631,#1f1c18 45%,#2c2925)`, shadow `0 3px 5px rgba(40,25,10,.45), inset 0 1px 0 rgba(255,255,255,.25)`. Centred on their value (top = position − 12px). Index line centred: 30 × 2px `#efe9df` on both caps.

## Interaction
- Pointer down anywhere on the 96×240 track. Ignore right-click.
- If the pointer is more than 12px from both caps and between them → drag moves the whole range (width preserved, clamped to 0–1).
- Otherwise the nearest cap jumps to the pointer and follows it. `hi` can't go below `lo` and vice versa.
- Track move/up on `window` so drags continue outside the strip. `touch-action: none`, cursor `ns-resize`.
- A track passes if every channel's value is within `[lo, hi]` (±0.005). Tick opacity updates live.
- Initial range per channel: the playlist's min/max for that attribute.

## Fonts
Archivo (400–800), JetBrains Mono (400, 700) — Google Fonts.

## Accessibility (to add in production)
Each cap should be a focusable `role="slider"` with `aria-valuemin/max/now` and `aria-valuetext` (e.g. "Energy minimum 50"); arrow keys step 1 unit, Shift+arrow 10.

## Data note
Spotify's Web API restricted audio-features access for new apps in late 2024 — confirm a data source before building.
