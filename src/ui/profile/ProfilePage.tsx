import { useMemo } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  SOUND_ROWS,
  type Track,
  displayValue,
  keyName,
  mostSimilar,
  reasonChips,
  CLOSE_MATCH,
  SIMILAR_COUNT,
  summarySentence,
  tempoBucket,
} from '../../domain';
import { usePlayer } from '../../player/store';
import { useStore } from '../../state/store';
import PlayPill from '../PlayPill';
import { TopBar } from '../TopBar';
import styles from './ProfilePage.module.css';

export default function ProfilePage() {
  const { trackId } = useParams<{ trackId: string }>();
  const tracks = useStore((s) => s.tracks);
  const playlists = useStore((s) => s.playlists);
  const activePlaylistId = useStore((s) => s.activePlaylistId);
  const setReference = useStore((s) => s.setReference);
  const navigate = useNavigate();

  const track = useMemo(() => tracks.find((t) => t.id === trackId) ?? null, [tracks, trackId]);

  const { top, closeCount } = useMemo(() => {
    if (!track || !track.features) return { top: [], closeCount: 0 };
    const all = mostSimilar(track, tracks, tracks.length);
    const close = all.filter((x) => x.sim >= CLOSE_MATCH);
    // Same set 'Use as reference' filters to: all close matches, or the top few if there are not enough.
    return { top: close.length >= SIMILAR_COUNT ? close : all.slice(0, SIMILAR_COUNT), closeCount: close.length };
  }, [track, tracks]);

  if (!track) return <Navigate to="/" replace />;

  const playlistName = playlists.find((p) => p.id === activePlaylistId)?.name ?? 'Playlist';
  const f = track.features;
  const norm = track.norm;
  const summary = summarySentence(track);
  const kName = keyName(track);

  const tune = () => {
    setReference(track.id);
    navigate(activePlaylistId ? `/playlist/${activePlaylistId}` : '/');
  };

  return (
    <div className={styles.page}>
      <TopBar
        left={
          <Link to={activePlaylistId ? `/playlist/${activePlaylistId}` : "/"} className={styles.back}>
            ← {playlistName}
          </Link>
        }
      />
      <div className={styles.body}>
        <div className={styles.left}>
          <section className={styles.hero}>
            {track.albumArt ? (
              <img className={styles.art} src={track.albumArt} alt="" />
            ) : (
              <div className={styles.art} />
            )}
            <div className={styles.heroText}>
              <div className={styles.eyebrowRow}>
                <div className={styles.eyebrow}>SOUND PROFILE</div>
                <PlayPill track={track} />
              </div>
              <h1 className={styles.title}>{track.title}</h1>
              <div className={styles.artists}>{track.artists.join(', ')}</div>
              {f ? (
                <>
                  {summary && <p className={styles.summary}>{summary}</p>}
                  <div className={styles.stats}>
                    <div>
                      <div className={styles.big}>{Math.round(f.tempo)}</div>
                      <div className={styles.caption}>BPM · {tempoBucket(f.tempo)}</div>
                    </div>
                    <div>
                      <div className={styles.big}>{displayValue(track, 'key')}</div>
                      <div className={styles.caption}>{kName ?? 'Key unknown'}</div>
                    </div>
                  </div>
                </>
              ) : (
                <p className={styles.summary}>No sound data for this track</p>
              )}
            </div>
          </section>

          {norm && (
            <section className={styles.how}>
              <div className={styles.howEyebrow}>HOW IT SOUNDS</div>
              {SOUND_ROWS.map((r) => (
                <div key={r.channel} className={styles.row}>
                  <div className={styles.label}>{r.label}</div>
                  <div>
                    <div className={styles.track}>
                      <div className={styles.fill} style={{ width: `${norm[r.channel] * 100}%` }} />
                    </div>
                    <div className={styles.ends}>
                      <span>{r.lowLabel}</span>
                      <span>{r.highLabel}</span>
                    </div>
                  </div>
                  <div className={styles.value}>{displayValue(track, r.channel)}</div>
                </div>
              ))}
            </section>
          )}
        </div>

        {f && (
          <aside className={styles.right}>
            <div className={styles.rhead}>
              <span className={styles.rtitle}>SOUNDS LIKE THIS</span>
              <span className={styles.rcount}>
                {closeCount} close {closeCount === 1 ? 'match' : 'matches'}
              </span>
            </div>
            <div className={styles.list}>
              {top.map(({ track: t, sim }, i) => {
                const pct = Math.round(sim);
                const chips = reasonChips(track, t);
                return (
                  <SimilarRow key={`${t.id}:${i}`} t={t} pct={pct} chips={chips} />
                );
              })}
            </div>
            <button type="button" className={styles.tune} onClick={tune}>
              Tune the playlist with this as reference
            </button>
          </aside>
        )}
      </div>
    </div>
  );
}

function SimilarRow({ t, pct, chips }: { t: Track; pct: number; chips: string[] }) {
  const mode = usePlayer((p) =>
    p.status === 'premium-required' || p.status === 'unsupported'
      ? 'off'
      : p.currentTrackId === t.id
        ? p.paused
          ? 'paused'
          : 'playing'
        : 'idle',
  );
  const toggle = usePlayer((p) => p.toggle);
  const play = () => {
    if (mode !== 'off') void toggle(t);
  };
  return (
    <div
      role="button"
      tabIndex={0}
      className={`${styles.item} ${mode === 'playing' ? styles.itemPlaying : ''}`}
      aria-label={`${mode === 'playing' ? 'Pause' : 'Play'} ${t.title}`}
      onClick={play}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          play();
        }
      }}
    >
      <div className={styles.itemTop}>
        {mode !== 'off' && (
          <span className={`${styles.ind} ${mode === 'playing' ? styles.indOn : ''}`} aria-hidden="true">
            {mode === 'playing' ? '❚❚' : '▶'}
          </span>
        )}
        <div className={styles.itemMain}>
          <div className={styles.itemTitle}>{t.title}</div>
          <div className={styles.itemMeta}>
            {t.artists.join(', ')} · {displayValue(t, 'tempo')} · {displayValue(t, 'key')}
          </div>
        </div>
        <Link to={`/track/${t.id}`} className={styles.profileLink} onClick={(e) => e.stopPropagation()}>
          profile →
        </Link>
        <div className={styles.pct}>
          <span>{pct}%</span>
          <div className={styles.pbar}>
            <div className={styles.pfill} style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>
      {chips.length > 0 && (
        <div className={styles.chips}>
          {chips.map((c) => (
            <span key={c} className={styles.chip}>
              {c}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
