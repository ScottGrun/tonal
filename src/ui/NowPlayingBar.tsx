import { useEffect, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { usePlayer } from '../player/store';
import { useStore } from '../state/store';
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
  const pct = dur ? Math.min(100, (pos / dur) * 100) : 0;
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
        <div className={s.fill} style={{ width: `${pct}%` }} />
      </div>
      <span className={s.time}>{fmt(dur)}</span>
    </>
  );
}

export default function NowPlayingBar() {
  const track = usePlayer((p) => p.track);
  const paused = usePlayer((p) => p.paused);
  const toggle = usePlayer((p) => p.toggle);
  const pause = usePlayer((p) => p.pause);
  const inPlaylist = useStore((st) => (track ? st.tracks.some((t) => t.id === track.id) : false));
  const visible = track !== null;

  useEffect(() => {
    document.body.toggleAttribute('data-player-bar', visible);
    return () => document.body.removeAttribute('data-player-bar');
  }, [visible]);

  if (!track) return null;
  const title = <span className={s.title}>{track.title}</span>;
  return (
    <div className={s.bar}>
      {track.albumArt ? <img className={s.art} src={track.albumArt} alt="" /> : <span className={s.art} />}
      <div className={s.text}>
        {inPlaylist ? (
          <Link to={`/track/${track.id}`} className={s.link}>
            {title}
          </Link>
        ) : (
          title
        )}
        <span className={s.artist}> · {track.artists.join(', ')}</span>
      </div>
      <button
        type="button"
        className={s.btn}
        aria-label={paused ? 'Play' : 'Pause'}
        onClick={() => (paused ? void toggle(track) : pause())}
      >
        {paused ? '▶' : '❚❚'}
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
