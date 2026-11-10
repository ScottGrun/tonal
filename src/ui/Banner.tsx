import { useMemo, useState } from 'react';
import { saveSignature, useMatchingTracks, usePassing, useStore } from '../state/store';
import s from './Banner.module.css';

export default function Banner() {
  const matching = useMatchingTracks();
  const { count, durationMs } = usePassing();
  const name = useStore((st) => st.newPlaylistName);
  const setName = useStore((st) => st.setNewPlaylistName);
  const save = useStore((st) => st.save);
  const saveStatus = useStore((st) => st.saveStatus);
  const savedUrl = useStore((st) => st.savedPlaylistUrl);
  const error = useStore((st) => st.error);
  const sourceId = useStore((st) => st.activePlaylistId);
  const sourceName = useStore((st) => st.playlists.find((p) => p.id === sourceId)?.name ?? '');
  const savedSignature = useStore((st) => st.savedSignature);
  const [editing, setEditing] = useState(false);
  const signature = useMemo(() => saveSignature(name, matching), [name, matching]);
  // Saved and nothing changed since: show the link. Any change to filters, order, exclusions or name brings Save back.
  const upToDate = saveStatus === 'saved' && !!savedUrl && signature === savedSignature;

  const covers = matching.slice(0, 5);
  const extra = count - covers.length;
  const minutes = Math.round(durationMs / 60000);

  const commit = () => {
    if (!name.trim()) setName(`${sourceName} (tuned)`);
    setEditing(false);
  };

  return (
    <section className={s.banner}>
      <div className={s.collage} aria-hidden="true">
        {covers.map((t, i) =>
          t.albumArt ? (
            <img key={t.id + i} className={s.tile} src={t.albumArt} alt="" />
          ) : (
            <span key={t.id + i} className={s.tile} />
          ),
        )}
        {extra > 0 && <span className={`${s.tile} ${s.more}`}>+{extra}</span>}
      </div>
      <div className={s.info}>
        <div className={s.eyebrow}>NEW PLAYLIST</div>
        <div className={s.titleRow}>
          {editing ? (
            <input
              className={s.input}
              value={name}
              autoFocus
              aria-label="Playlist name"
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => setName(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') commit();
              }}
            />
          ) : (
            <>
              <h1 className={s.title}>
                <button
                  type="button"
                  className={s.titleButton}
                  title="Click to rename"
                  aria-label={`Rename playlist: ${name}`}
                  onClick={() => setEditing(true)}
                >
                  {name}
                </button>
              </h1>
            </>
          )}
        </div>
        <div className={s.meta}>
          {count} {count === 1 ? 'track' : 'tracks'} · {minutes} min · from {sourceName}
        </div>
      </div>
      <div className={s.action}>
        {upToDate ? (
          <a className={s.open} href={savedUrl!} target="_blank" rel="noreferrer">
            Open in Spotify ↗
          </a>
        ) : (
          <>
            {saveStatus === 'error' && (
              <span className={s.errNote} title={error ?? undefined}>
                Could not save. Try again.
              </span>
            )}
            <button
              className={s.save}
              disabled={count === 0 || saveStatus === 'saving'}
              onClick={() => void save()}
            >
              {saveStatus === 'saving' ? 'Saving…' : saveStatus === 'saved' ? 'Save as new playlist' : 'Save to Spotify'}
            </button>
          </>
        )}
      </div>
    </section>
  );
}
