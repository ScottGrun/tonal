import { memo, useEffect, useRef } from 'react';
import { CHANNEL_LABELS, rangeLabel, unitLabel, type Channel, type Track } from '../domain';
import { useStore } from '../state/store';
import { useTheme } from './theme';
import s from './Fader.module.css';

const W = 44;
const H = 170;
const STEP = 0.01;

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
    // Dense playlists get a darker peak so the heatmap has real contrast; sparse ones keep the spec tick colours.
    const dense = max > 2;
    const shade = (n: number) => (dense ? Math.max(0.12, Math.pow(n / max, 0.7)) : 1);
    const draw = (cv: HTMLCanvasElement | null, color: string) => {
      const ctx = cv?.getContext('2d');
      if (!cv || !ctx) return;
      cv.width = W * dpr;
      cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = color;
      for (let y = 0; y < H; y++) {
        if (!counts[y]) continue;
        ctx.globalAlpha = shade(counts[y]);
        ctx.fillRect(14, y, 16, 1);
      }
    };
    // Sparse: .14 out of range, .36 in range (bright composites over dim). Dense peak: .3 out, .9 in.
    // Ink colour comes from the theme (--canvas-ink holds "r, g, b").
    const ink = getComputedStyle(document.documentElement).getPropertyValue('--canvas-ink').trim() || '31, 28, 24';
    draw(dimRef.current, `rgba(${ink},${dense ? 0.3 : 0.14})`);
    draw(brightRef.current, `rgba(${ink},${dense ? 0.857 : 0.256})`);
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
  const extLo = useStore((st) => st.playlistExtents?.[channel].lo ?? 0);
  const extHi = useStore((st) => st.playlistExtents?.[channel].hi ?? 1);
  const tracks = useStore((st) => st.tracks);
  const scale = useStore((st) => st.scale);

  const latest = useRef({ lo, hi });
  latest.current = { lo, hi };
  const drag = useRef<{ handle: 'lo' | 'hi'; id: number } | null>(null);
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

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const v = valueAt(e.clientY);
    const { lo: l, hi: h } = latest.current;
    const dl = Math.abs(v - l);
    const dh = Math.abs(v - h);
    const handle: 'lo' | 'hi' = dh < dl ? 'hi' : dl < dh ? 'lo' : v >= h ? 'hi' : 'lo';
    drag.current = { handle, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
    move(handle, v);
    e.preventDefault();
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (drag.current?.id === e.pointerId) move(drag.current.handle, valueAt(e.clientY));
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (drag.current?.id !== e.pointerId) return;
    move(drag.current.handle, valueAt(e.clientY), true);
    drag.current = null;
  };

  const onKey = (handle: 'lo' | 'hi') => (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? STEP * 5 : STEP;
    let d = 0;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') d = step;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') d = -step;
    else return;
    e.preventDefault();
    const cur = latest.current[handle];
    move(handle, Math.min(1, Math.max(0, cur + d)), true);
  };

  const label = CHANNEL_LABELS[channel];
  const text = rangeLabel(channel, lo, hi, scale);
  const bandTop = (1 - hi) * H;
  const bandH = Math.max(0, (hi - lo) * H);

  return (
    <div className={s.card}>
      <div className={s.name}>{label}</div>
      <div className={s.value}>{text}</div>
      <div className={s.unit}>{unitLabel(channel)}</div>
      <div
        ref={areaRef}
        className={s.area}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className={s.groove} />
        <div className={s.band} style={{ top: bandTop, height: bandH }} />
        <Ticks tracks={tracks} channel={channel} lo={lo} hi={hi} />
        <div
          className={`${s.handle} ${s.max}`}
          style={{ top: (1 - hi) * H - 9 }}
          role="slider"
          tabIndex={0}
          aria-orientation="vertical"
          aria-label={`${label} maximum`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(hi * 100)}
          aria-valuetext={text}
          onKeyDown={onKey('hi')}
        >
          MAX
        </div>
        <div
          className={`${s.handle} ${s.min}`}
          style={{ top: (1 - lo) * H - 9 }}
          role="slider"
          tabIndex={0}
          aria-orientation="vertical"
          aria-label={`${label} minimum`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(lo * 100)}
          aria-valuetext={text}
          onKeyDown={onKey('lo')}
        >
          MIN
        </div>
      </div>
      <div className={s.foot}>list {rangeLabel(channel, extLo, extHi, scale)}</div>
    </div>
  );
}

export default memo(Fader);
