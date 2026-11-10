import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Track } from '../domain';
import { usePlayer } from '../player/store';
import s from './ContextMenu.module.css';

interface Props {
  x: number;
  y: number;
  title: string;
  trackId: string;
  track: Track;
  excluded: boolean;
  onClose: () => void;
  onReference: () => void;
  onToggle: () => void;
}

export default function ContextMenu({ x, y, title, trackId, track, excluded, onClose, onReference, onToggle }: Props) {
  const navigate = useNavigate();
  const status = usePlayer((p) => p.status);
  const isPlaying = usePlayer((p) => p.currentTrackId === trackId && !p.paused);
  const toggle = usePlayer((p) => p.toggle);
  const canPlay = status !== 'premium-required' && status !== 'unsupported';
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const m = 8;
    setPos({
      left: Math.max(m, Math.min(x, window.innerWidth - el.offsetWidth - m)),
      top: Math.max(m, Math.min(y, window.innerHeight - el.offsetHeight - m)),
    });
  }, [x, y]);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onClose, true);
    window.addEventListener('resize', onClose);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onClose, true);
      window.removeEventListener('resize', onClose);
    };
  }, [onClose]);

  const act = (fn: () => void) => () => {
    fn();
    onClose();
  };

  return (
    <div
      ref={ref}
      className={s.menu}
      style={pos}
      role="menu"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className={s.title}>{title}</div>
      {canPlay && (
        <button className={s.item} role="menuitem" onClick={act(() => void toggle(track))}>
          {isPlaying ? '❚❚ Pause' : '▶ Play'}
        </button>
      )}
      <button className={s.item} role="menuitem" onClick={act(onReference)}>
        <span className={s.dot}>●</span> Use as reference
      </button>
      <button className={s.item} role="menuitem" onClick={act(() => navigate(`/track/${trackId}`))}>
        View sound profile
      </button>
      <button className={s.item} role="menuitem" onClick={act(onToggle)}>
        {excluded ? 'Add back to new playlist' : 'Remove from new playlist'}
      </button>
    </div>
  );
}
