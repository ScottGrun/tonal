import { memo, useEffect, useRef } from 'react';
import { CHANNEL_LABELS, denormalize, rangeLabel, type Channel, type Track } from '../domain';
import { useStore } from '../state/store';
import s from './Fader.module.css';
import { useTheme } from './theme';

/** Track geometry in px (design spec: 96 x 240). */
const W = 96;
const H = 240;
const CAP_H = 24;
/** Pointer must be farther than this from both caps (and between them) to drag the whole range. */
const GRAB = 12;

/** Short strip names and range words per channel (design handoff). */
const NAMES: Partial<Record<Channel, string>> = { instrumental: 'INSTR' };
const WORDS: Record<Channel, { low: string; high: string }> = {
  tempo: { low: 'Slow', high: 'Fast' },
  key: { low: 'A♭m', high: 'D♭m' },
  energy: { low: 'Calm', high: 'Intense' },
  dance: { low: 'Loose', high: 'Danceable' },
  mood: { low: 'Dark', high: 'Bright' },
  acoustic: { low: 'Electronic', high: 'Acoustic' },
  loudness: { low: 'Quiet', high: 'Loud' },
  instrumental: { low: 'Vocal', high: 'Instrumental' },
};

const SCALE = Array.from({ length: 11 }, (_, i) => ({
  top: (i / 10) * H,
  major: i % 5 === 0,
  label: i % 5 === 0 ? String(10 - i) : '',
}));

/** Static tick layers. The bright layer is clipped to the range by CSS, so dragging never redraws. */
const Ticks = memo(function Ticks({ tracks, channel, lo, hi }: { tracks: Track[]; channel: Channel; lo: number; hi: number }) {
  const dimRef = useRef<HTMLCanvasElement>(null);
  const brightRef = useRef<HTMLCanvasElement>(null);

  const theme = useTheme();

  useEffect(() => {
    const dpr = window.devicePixelRatio || 1;
    // Density heatmap: count tracks per pixel row, then shade each row on a power curve relative to the
    // busiest row. A playlist with one track per row looks exactly like plain ticks; dense playlists
    // show where songs cluster instead of a solid black bar.
    const counts = new Uint32Array(H);
    let max = 0;
    for (const t of tracks) {
      if (!t.norm) continue;
      const y = Math.round((1 - t.norm[channel]) * (H - 1));
      if (++counts[y] > max) max = counts[y];
    }
    const dense = max > 2;
    const shade = (n: number) => (dense ? Math.max(0.12, Math.pow(n / max, 0.7)) : 1);
    const draw = (cv: HTMLCanvasElement | null, alpha: number) => {
      const ctx = cv?.getContext('2d');
      if (!cv || !ctx) return;
      cv.width = W * dpr;
      cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = getComputedStyle(cv).getPropertyValue('--f-tick').trim() || '#1f1c18';
      for (let y = 0; y < H; y++) {
        if (!counts[y]) continue;
        ctx.globalAlpha = alpha * shade(counts[y]);
        ctx.fillRect(62, y, 8, 1);
      }
    };
    // Spec: .3 outside the range, .85 inside. The bright layer composites over the dim one:
    // 1 - (1 - .3)(1 - .786) = .85.
    draw(dimRef.current, 0.3);
    draw(brightRef.current, 0.786);
  }, [tracks, channel, theme]);

  return (
    <>
      <canvas ref={dimRef} className={s.canvas} />
      <canvas
        ref={brightRef}
        className={s.canvas}
        style={{ clipPath: `inset(${(1 - hi) * H}px 0 ${lo * H}px 0)` }}
      />
    </>
  );
});

function Fader({ channel }: { channel: Channel }) {
  const lo = useStore((st) => st.ranges?.[channel].lo ?? 0);
  const hi = useStore((st) => st.ranges?.[channel].hi ?? 1);
  const tracks = useStore((st) => st.tracks);
  const scale = useStore((st) => st.scale);

  const latest = useRef({ lo, hi });
  latest.current = { lo, hi };
  const drag = useRef<{ mode: 'lo' | 'hi' | 'move'; id: number; v0: number; start: { lo: number; hi: number } } | null>(null);
  const pending = useRef<{ lo: number; hi: number } | null>(null);
  const raf = useRef(0);
  const areaRef = useRef<HTMLDivElement>(null);

  const flush = () => {
    raf.current = 0;
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    useStore.getState().setRange(channel, p);
  };
  const push = (next: { lo: number; hi: number }, immediate = false) => {
    latest.current = next;
    pending.current = next;
    if (immediate) {
      if (raf.current) cancelAnimationFrame(raf.current);
      flush();
    } else if (!raf.current) raf.current = requestAnimationFrame(flush);
  };
  useEffect(() => () => {
    if (raf.current) cancelAnimationFrame(raf.current);
  }, []);

  const valueAt = (clientY: number) => {
    const r = areaRef.current!.getBoundingClientRect();
    return Math.min(1, Math.max(0, 1 - (clientY - r.top) / r.height));
  };
  const move = (handle: 'lo' | 'hi', v: number, immediate = false) => {
    const cur = latest.current;
    push(handle === 'hi' ? { lo: cur.lo, hi: Math.max(v, cur.lo) } : { lo: Math.min(v, cur.hi), hi: cur.hi }, immediate);
  };
  const apply = (d: NonNullable<typeof drag.current>, v: number, immediate = false) => {
    if (d.mode === 'move') {
      const w = d.start.hi - d.start.lo;
      const l = Math.max(0, Math.min(1 - w, d.start.lo + v - d.v0));
      push({ lo: l, hi: l + w }, immediate);
    } else move(d.mode, v, immediate);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const v = valueAt(e.clientY);
    const { lo: l, hi: h } = latest.current;
    const dl = Math.abs(v - l) * H;
    const dh = Math.abs(v - h) * H;
    let mode: 'lo' | 'hi' | 'move' = dh < dl ? 'hi' : dl < dh ? 'lo' : v >= h ? 'hi' : 'lo';
    if (dh > GRAB && dl > GRAB && v > l && v < h) mode = 'move';
    drag.current = { mode, id: e.pointerId, v0: v, start: { lo: l, hi: h } };
    e.currentTarget.setPointerCapture(e.pointerId);
    if (mode !== 'move') apply(drag.current, v);
    e.preventDefault();
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (drag.current?.id === e.pointerId) apply(drag.current, valueAt(e.clientY));
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    apply(d, valueAt(e.clientY), true);
    drag.current = null;
  };

  // One keyboard step is one display unit (1 BPM, 1 Camelot number, 1 dB, 1 of 100); Shift = 10.
  const unit =
    channel === 'tempo'
      ? 1 / (scale.tempo.hi - scale.tempo.lo)
      : channel === 'loudness'
        ? 1 / (scale.loudness.hi - scale.loudness.lo)
        : channel === 'key'
          ? 1 / 12
          : 0.01;
  const onKey = (handle: 'lo' | 'hi') => (e: React.KeyboardEvent) => {
    const step = unit * (e.shiftKey ? 10 : 1);
    let d = 0;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') d = step;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') d = -step;
    else return;
    e.preventDefault();
    const cur = latest.current[handle];
    move(handle, Math.min(1, Math.max(0, cur + d)), true);
  };

  const label = NAMES[channel] ?? CHANNEL_LABELS[channel];
  const words = WORDS[channel];
  const text = rangeLabel(channel, lo, hi, scale);
  const aria = (which: 'minimum' | 'maximum', v: number) => ({
    role: 'slider' as const,
    tabIndex: 0,
    'aria-orientation': 'vertical' as const,
    'aria-label': `${label} ${which}`,
    'aria-valuemin': denormalize(channel, 0, scale),
    'aria-valuemax': denormalize(channel, 1, scale),
    'aria-valuenow': denormalize(channel, v, scale),
    'aria-valuetext': `${label.charAt(0) + label.slice(1).toLowerCase()} ${which} ${denormalize(channel, v, scale)}`,
  });

  return (
    <div className={s.strip}>
      <span className={s.name}>{label}</span>
      <div className={s.glass}>
        <span className={s.readout}>{text}</span>
      </div>
      <span className={s.word}>{words.high}</span>
      <div className={s.trackBox}>
        <div
          ref={areaRef}
          className={s.track}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {SCALE.map((t, i) => (
            <div key={i}>
              <div className={s.scaleTick} style={{ top: t.top, width: t.major ? 12 : 7, left: 34 - (t.major ? 12 : 7) }} />
              {t.label && (
                <span className={s.scaleLabel} style={{ top: t.top }}>
                  {t.label}
                </span>
              )}
            </div>
          ))}
          <Ticks tracks={tracks} channel={channel} lo={lo} hi={hi} />
          <div className={s.slot} />
          <div className={s.band} style={{ top: (1 - hi) * H, height: Math.max(0, (hi - lo) * H) }} />
          <div className={s.cap} style={{ top: (1 - hi) * H - CAP_H / 2 }} {...aria('maximum', hi)} onKeyDown={onKey('hi')}>
            <div className={s.index} />
          </div>
          <div className={s.cap} style={{ top: (1 - lo) * H - CAP_H / 2 }} {...aria('minimum', lo)} onKeyDown={onKey('lo')}>
            <div className={s.index} />
          </div>
        </div>
      </div>
      <span className={s.word}>{words.low}</span>
    </div>
  );
}

export default memo(Fader);
