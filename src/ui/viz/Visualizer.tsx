import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { usePlayer } from '../../player/store';
import { useStore } from '../../state/store';
import type { AudioFeatures } from '../../domain/types';
import s from './Visualizer.module.css';

type Mode = 'bars' | 'tunnel';
const MODE_KEY = 'tonal:viz-mode';
const loadMode = (): Mode => {
  try {
    return localStorage.getItem(MODE_KEY) === 'tunnel' ? 'tunnel' : 'bars';
  } catch {
    return 'bars';
  }
};

const mod = (x: number, d: number) => ((x % d) + d) % d;

function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 0) % 2147483646) + 1;
}

function foldBpm(raw: number | undefined): number {
  let b = raw && Number.isFinite(raw) && raw > 0 ? raw : 120;
  while (b < 70) b *= 2;
  while (b > 180) b /= 2;
  return Math.round(b);
}

/**
 * Phase sync: the playback position (seconds) CSS animations are phase-locked to. It changes only on
 * track/bpm change, play/pause, or a position jump (>1.5s vs expected), never on ordinary ticks,
 * so running animations are not restarted.
 */
function useSyncPos(trackId: string, bpm: number): number {
  const [sync, setSync] = useState(() => usePlayer.getState().positionMs / 1000);
  const anchor = useRef({ pos: 0, at: 0, paused: true, id: '' });
  useEffect(() => {
    setSync(usePlayer.getState().positionMs / 1000);
  }, [trackId, bpm]);
  useEffect(() => {
    const st0 = usePlayer.getState();
    anchor.current = { pos: st0.positionMs, at: performance.now(), paused: st0.paused, id: st0.track?.id ?? '' };
    return usePlayer.subscribe((st) => {
      const now = performance.now();
      const a = anchor.current;
      const expected = a.paused ? a.pos : a.pos + (now - a.at);
      const id = st.track?.id ?? '';
      const trigger = Math.abs(st.positionMs - expected) > 1500 || st.paused !== a.paused || id !== a.id;
      anchor.current = { pos: st.positionMs, at: now, paused: st.paused, id };
      if (trigger) setSync(st.positionMs / 1000);
    });
  }, []);
  return sync;
}

interface Band {
  hi: number;
  lo: number;
  mid: number;
  dur: number;
  stagger: number;
  fall: number;
}

const clamp01 = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d);

/**
 * A per-track spectrum profile. The overall shape comes from the track's sound data (danceable/energetic
 * tracks are bass-heavy, bright non-acoustic tracks have hot highs, vocal/melodic tracks bump the mids,
 * loud tracks sit higher), then a seeded contour of three random waves makes every track distinct.
 * Rhythm also varies: highs tick on the half beat for danceable tracks, some bands breathe every two beats.
 */
function makeBands(seedId: string, f: AudioFeatures | undefined, beat: number): Band[] {
  let seed = hashId(seedId);
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const energy = clamp01(f?.energy, 0.6);
  const dance = clamp01(f?.danceability, 0.5);
  const acoustic = clamp01(f?.acousticness, 0.3);
  const instr = clamp01(f?.instrumentalness, 0.2);
  const loud = clamp01(f ? (f.loudness + 30) / 30 : undefined, 0.7);
  const bass = 0.45 + dance * 0.35 + energy * 0.2;
  const highs = 0.15 + energy * 0.45 * (1 - acoustic * 0.7);
  const midAt = 0.25 + rnd() * 0.45;
  const midAmp = 0.15 + (1 - instr) * 0.25 * rnd() + acoustic * 0.15;
  const waves = [0, 1, 2].map(() => ({ k: 1 + rnd() * 6, p: rnd() * Math.PI * 2, a: 0.06 + rnd() * 0.12 }));
  const level = 0.5 + loud * 0.3 + energy * 0.2;
  return Array.from({ length: 32 }, (_, i) => {
    const x = i / 31;
    let shape = bass * (1 - x) ** 1.6 + highs * x ** 1.3 + midAmp * Math.exp(-(((x - midAt) / 0.16) ** 2));
    for (const w of waves) shape += w.a * Math.sin(x * w.k * Math.PI + w.p);
    const top = Math.min(0.97, Math.max(0.12, (0.2 + shape) * level + 0.1 * (rnd() - 0.5)));
    const hi = Math.round((1 - top) * 100);
    const lo = Math.round(Math.min(97, hi + 15 + (30 + (1 - energy) * 25) * rnd()));
    const r = rnd();
    const dur = x > 0.55 && dance > 0.55 ? beat / 2 : r < 0.18 ? beat * 2 : beat;
    return {
      hi,
      lo,
      mid: Math.round(hi + (lo - hi) * 0.25),
      dur: +dur.toFixed(4),
      stagger: +(rnd() * 0.08).toFixed(3),
      fall: Math.round(30 + 70 * rnd()),
    };
  });
}

const AXIS = ['60', '150', '400', '1K', '2.5K', '6K', '16K'];
const RINGS = 12;
const IDLE_BANDS = Array.from({ length: 32 }, (_, i) => i);

export default function Visualizer() {
  const track = usePlayer((p) => p.track);
  const paused = usePlayer((p) => p.paused);
  const full = useStore((st) => (track ? st.tracks.find((t) => t.id === track.id) : undefined));
  const [mode, setModeState] = useState<Mode>(loadMode);

  const trackId = track?.id ?? '';
  const bpm = foldBpm(full?.features?.tempo);
  const rawEnergy = full?.features?.energy;
  const energy = typeof rawEnergy === 'number' && Number.isFinite(rawEnergy) ? Math.min(1, Math.max(0, rawEnergy)) : 0.6;
  const beat = 60 / bpm;
  const sync = useSyncPos(trackId, bpm);

  const setMode = (m: Mode) => {
    setModeState(m);
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {
      /* ignore */
    }
  };

  const features = full?.features ?? undefined;
  const bands = useMemo(() => makeBands(trackId, features, beat), [trackId, features, beat]);
  const span = beat * RINGS;
  const twist = Math.round(15 + energy * 75);

  const camelot = full?.camelot ? `${full.camelot.n}${full.camelot.letter}` : null;
  const meta = camelot ? `${bpm} BPM · ${camelot}` : `${bpm} BPM`;
  const info = track ? `${track.title} · ${track.artists.join(', ')}` : '';
  const playing = track !== null;

  return (
    <div className={s.root}>
      <div className={`${s.screen} ${paused ? s.paused : ''}`}>
        {playing && (
          <div className={s.header}>
            <span className={s.headTitle}>{info}</span>
            <span className={s.headMeta}>{meta}</span>
          </div>
        )}
        {mode === 'bars' ? (
          <div className={s.barsWrap}>
            <div className={s.bars} role="img" aria-label="Animated 32-band LED spectrum analyzer">
              {IDLE_BANDS.map((i) => {
                const b = bands[i];
                const delay = `${(-mod(sync - b.stagger, b.dur)).toFixed(3)}s`;
                return (
                  <div className={s.band} key={i}>
                    <div className={s.cells} />
                    {playing && (
                      <>
                        <div
                          className={s.lvl}
                          style={{ '--hi': `${b.hi}%`, '--mid': `${b.mid}%`, '--lo': `${b.lo}%`, animationDuration: `${b.dur}s`, animationDelay: delay } as CSSProperties}
                        >
                          <div className={s.lit} />
                          <div className={s.hot} />
                        </div>
                        <div
                          className={s.peak}
                          style={{ top: `${b.hi}%`, '--fall': `${b.fall}px`, animationDuration: `${b.dur}s`, animationDelay: delay } as CSSProperties}
                        />
                      </>
                    )}
                  </div>
                );
              })}
            </div>
            <div className={s.axis} aria-hidden="true">
              {AXIS.map((a) => (
                <span key={a}>{a}</span>
              ))}
            </div>
          </div>
        ) : (
          <div className={s.tunnel} role="img" aria-label="Amber squares zooming out of the centre like a tunnel, pulsing with the beat">
            <div className={s.tunnelCenter}>
              {playing &&
                Array.from({ length: RINGS }, (_, i) => (
                  <div
                    key={i}
                    className={s.zoom}
                    style={{ '--twist': `${twist}deg`, animationDuration: `${span.toFixed(4)}s`, animationDelay: `${(-mod(sync + i * beat, span)).toFixed(3)}s` } as CSSProperties}
                  />
                ))}
              <div className={s.dot} />
            </div>
            {playing && (
              <>
                <div className={s.marqueeBar} aria-hidden="true">
                  <div className={s.marquee}>
                    {[0, 1].map((k) => (
                      <span key={k} className={s.marqueeItem}>
                        {`${info.toUpperCase()}  ·  ${meta}  ·  ENERGY ${Math.round(energy * 100)}`}
                      </span>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
        {!playing && <div className={s.idle}>PRESS PLAY ON ANY TRACK</div>}
      </div>
      <div className={s.keys}>
        <button type="button" className={`${s.key} ${mode === 'bars' ? s.keyOn : s.keyOff}`} aria-pressed={mode === 'bars'} onClick={() => setMode('bars')}>
          BARS
        </button>
        <button type="button" className={`${s.key} ${mode === 'tunnel' ? s.keyOn : s.keyOff}`} aria-pressed={mode === 'tunnel'} onClick={() => setMode('tunnel')}>
          TUNNEL
        </button>
      </div>
    </div>
  );
}
