import { useMemo, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../state/store';
import s from './PlaylistGrid.module.css';

const fold = (v: string) =>
  v
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

export default function PlaylistGrid() {
  const playlists = useStore((st) => st.playlists);
  const status = useStore((st) => st.playlistsStatus);
  const error = useStore((st) => st.error);
  const navigate = useNavigate();
  const openPlaylist = (id: string) => navigate(`/playlist/${id}`);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = fold(query);
    return q ? playlists.filter((p) => fold(p.name).includes(q)) : playlists;
  }, [playlists, query]);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setQuery('');
    } else if (e.key === 'Enter' && filtered.length > 0) {
      e.preventDefault();
      openPlaylist(filtered[0].id);
    }
  };

  const retry = () => {
    void useStore.getState().init();
  };

  const loading = status === 'idle' || status === 'loading';
  const isError = status === 'error';

  let body;
  if (loading) {
    body = (
      <div className={s.grid} role="status" aria-busy="true" aria-label="Loading your playlists">
        {Array.from({ length: 18 }, (_, i) => (
          <div key={i} className={s.card} aria-hidden="true" style={{ animationDelay: `${(i % 6) * 60}ms` }}>
            <span className={`${s.cover} ${s.skeleton}`} />
            <span className={`${s.skeleton} ${s.skelLine}`} style={{ width: `${55 + ((i * 37) % 35)}%` }} />
            <span className={`${s.skeleton} ${s.skelLine} ${s.skelShort}`} />
          </div>
        ))}
      </div>
    );
  } else if (isError) {
    body = (
      <div className={s.message}>
        <p>{error ?? 'Could not load your playlists.'}</p>
        <button className={s.retry} onClick={retry}>
          Try again
        </button>
      </div>
    );
  } else if (playlists.length === 0) {
    body = <p className={s.message}>You don’t have any playlists yet. Create one in Spotify and it will show up here.</p>;
  } else if (filtered.length === 0) {
    body = <p className={s.message}>No playlists match “{query}”</p>;
  } else {
    body = (
      <div className={s.grid}>
        {filtered.map((p) => (
          <button
            key={p.id}
            className={s.card}
            onClick={() => openPlaylist(p.id)}
            aria-label={`${p.name}, ${p.trackCount} tracks`}
          >
            {p.imageUrl ? (
              <img className={s.cover} src={p.imageUrl} alt="" loading="lazy" decoding="async" />
            ) : (
              <span className={s.cover} />
            )}
            <span className={s.name}>{p.name}</span>
            <span className={s.count}>{p.trackCount} tracks</span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <section className={s.root}>
      <div className={s.eyebrow}>
        YOUR PLAYLISTS
        {status === 'ready' && playlists.length > 0 ? ` · ${playlists.length}` : ''}
        {loading && <span className={s.loadingDots}> · LOADING</span>}
      </div>
      <label className={s.srOnly} htmlFor="playlist-search">
        Search playlists
      </label>
      <input
        id="playlist-search"
        className={s.search}
        type="text"
        autoFocus
        autoComplete="off"
        spellCheck={false}
        placeholder="Search playlists"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={onKeyDown}
      />
      <div className={s.results}>{body}</div>
    </section>
  );
}
