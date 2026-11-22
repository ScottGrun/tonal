import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../state/store';
import s from './PlaylistPicker.module.css';

const Cover = ({ url, size }: { url: string | null; size: number }) =>
  url ? (
    <img className={s.cover} src={url} alt="" width={size} height={size} style={{ width: size, height: size }} />
  ) : (
    <span className={s.cover} style={{ width: size, height: size }} />
  );

export default function PlaylistPicker() {
  const playlists = useStore((st) => st.playlists);
  const activeId = useStore((st) => st.activePlaylistId);
  const navigate = useNavigate();
  const openPlaylist = (id: string) => navigate(`/playlist/${id}`);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const active = playlists.find((p) => p.id === activeId) ?? null;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className={s.root} ref={rootRef}>
      <button className={s.button} onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open}>
        {active && <Cover url={active.imageUrl} size={24} />}
        <span className={s.name}>{active ? active.name : 'Choose a playlist'}</span>
        {active && <span className={s.count}>{active.trackCount} tracks</span>}
        <span className={s.caret}>▾</span>
      </button>
      {open && (
        <ul className={s.menu} role="listbox">
          {playlists.length === 0 && <li className={s.empty}>No playlists found</li>}
          {playlists.map((p) => (
            <li key={p.id} role="option" aria-selected={p.id === activeId}>
              <button
                className={`${s.item} ${p.id === activeId ? s.current : ''}`}
                onClick={() => {
                  setOpen(false);
                  openPlaylist(p.id);
                }}
              >
                <Cover url={p.imageUrl} size={32} />
                <span className={s.itemName}>{p.name}</span>
                <span className={s.count}>{p.trackCount}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
