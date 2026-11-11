import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { setQueueProvider, usePlayer } from '../player/store';
import { getVisibleTracks, useStore, useVisibleTracks } from '../state/store';
import s from './NowPlayingBar.module.css';

const fmt = (ms: number) => {
  const t = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

/** Only this component subscribes to position, so ticks never re-render rows or pages. */
function Progress() {
  const pos = usePlayer((p) => p.positionMs);
  const dur = usePlayer((p) => p.durationMs);
  const seek = usePlayer((p) => p.seek);
  const paused = usePlayer((p) => p.paused);
  const fillRef = useRef<HTMLDivElement>(null);
  const anchor = useRef({ pos, at: performance.now() });

  useEffect(() => {
    anchor.current = { pos, at: performance.now() };
    const el = fillRef.current;
    if (!el) return;
    const width = (ms: number) => (dur ? `${Math.min(100, (ms / dur) * 100)}%` : '0%');
    el.style.width = width(pos);
    if (paused) return;
    let raf = requestAnimationFrame(function frame(now) {
      el.style.width = width(anchor.current.pos + (now - anchor.current.at));
      raf = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(raf);
  }, [pos, dur, paused]);

  return (
    <>
      <span className={s.time}>{fmt(pos)}</span>
      <div
        className={s.progress}
        role="slider"
        aria-label="Seek"
        aria-valuemin={0}
        aria-valuemax={dur}
        aria-valuenow={Math.round(pos)}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          if (dur && r.width) seek(((e.clientX - r.left) / r.width) * dur);
        }}
      >
        <div className={s.fill} ref={fillRef} />
      </div>
      <span className={s.time}>{fmt(dur)}</span>
    </>
  );
}

/**
 * Fixed-width title/artist box. When the text overflows it scrolls slowly to the end and back
 * (CSS animation, distance measured here), so long names never push the controls around.
 */
function Marquee({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLSpanElement>(null);
  const [dist, setDist] = useState(0);
  useEffect(() => {
    const b = box.current;
    const i = inner.current;
    if (!b || !i) return;
    const measure = () => {
      const over = Math.ceil(i.scrollWidth - b.clientWidth);
      setDist(over > 0 ? over + 16 : 0); // + the 16px edge fade
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(b);
    ro.observe(i);
    return () => ro.disconnect();
  }, []);
  const style = dist
    ? ({ ['--dist' as string]: `-${dist}px`, ['--dur' as string]: `${Math.max(6, dist / 25 + 4)}s` } as CSSProperties)
    : undefined;
  return (
    <div ref={box} className={`${s.text} ${dist ? s.scrolling : ''}`}>
      <span ref={inner} className={s.marquee} style={style}>
        {children}
      </span>
    </div>
  );
}

export default function NowPlayingBar() {
  const track = usePlayer((p) => p.track);
  const paused = usePlayer((p) => p.paused);
  const toggle = usePlayer((p) => p.toggle);
  const pause = usePlayer((p) => p.pause);
  const inPlaylist = useStore((st) => (track ? st.tracks.some((t) => t.id === track.id) : false));
  const visible = track !== null;
  const next = usePlayer((p) => p.next);
  const previous = usePlayer((p) => p.previous);
  const canRestart = usePlayer((p) => p.positionMs > 3000);
  const queue = useVisibleTracks();
  const idx = track ? queue.findIndex((t) => t.id === track.id) : -1;
  const hasNext = idx < 0 ? queue.length > 0 : idx < queue.length - 1;
  const hasPrev = canRestart || idx > 0;

  useEffect(() => {
    setQueueProvider(getVisibleTracks);
    return () => setQueueProvider(null);
  }, []);

  useEffect(() => {
    document.body.toggleAttribute('data-player-bar', visible);
    return () => document.body.removeAttribute('data-player-bar');
  }, [visible]);

  if (!track) return null;
  const title = <span className={s.title}>{track.title}</span>;
  return (
    <div className={s.bar}>
      {track.albumArt ? <img className={s.art} src={track.albumArt} alt="" /> : <span className={s.art} />}
      <Marquee key={track.id}>
        {inPlaylist ? (
          <Link to={`/track/${track.id}`} className={s.link}>
            {title}
          </Link>
        ) : (
          title
        )}
        <span className={s.artist}> · {track.artists.join(', ')}</span>
      </Marquee>
      <button type="button" className={s.btn} aria-label="Previous track" disabled={!hasPrev} onClick={() => void previous()}>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
          <rect x="1" y="1" width="2" height="10" />
          <path d="M11 1v10L4.5 6z" />
        </svg>
      </button>
      <button
        type="button"
        className={s.btn}
        aria-label={paused ? 'Play' : 'Pause'}
        onClick={() => (paused ? void toggle(track) : pause())}
      >
        {paused ? '▶' : '❚❚'}
      </button>
      <button type="button" className={s.btn} aria-label="Next track" disabled={!hasNext} onClick={() => void next()}>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
          <path d="M1 1v10l6.5-5z" />
          <rect x="9" y="1" width="2" height="10" />
        </svg>
      </button>
      <Progress />
      <Volume />
    </div>
  );
}

function Volume() {
  const volume = usePlayer((p) => p.volume);
  const setVolume = usePlayer((p) => p.setVolume);
  return (
    <label className={s.volume}>
      <span className={s.volLabel}>VOL</span>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={Math.round(volume * 100)}
        onChange={(e) => setVolume(Number(e.target.value) / 100)}
        className={s.volRange}
        style={{ '--vol': `${volume * 100}%` } as CSSProperties}
        aria-label="Volume"
      />
    </label>
  );
}
