import { useEffect, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { isLoggedIn } from '../spotify/auth';
import { useStore } from '../state/store';
import { LoadStatusPanel } from './LoadStatus';
import { LoginScreen } from './Screens';

export default function AuthGate({ children, requireTracks }: { children: ReactNode; requireTracks?: boolean }) {
  useStore((s) => s.user); // re-render on sign out
  const loggedIn = isLoggedIn();
  const playlistsStatus = useStore((s) => s.playlistsStatus);
  const activeId = useStore((s) => s.activePlaylistId);
  const loadStatus = useStore((s) => s.loadStatus);

  useEffect(() => {
    if (!loggedIn) return;
    const st = useStore.getState();
    if (st.playlistsStatus !== 'idle') return;
    void st.init().then((id) => {
      const cur = useStore.getState();
      if (id && cur.activePlaylistId === null) void cur.openPlaylist(id);
    });
  }, [loggedIn]);

  if (!loggedIn) return <LoginScreen />;
  if (requireTracks) {
    if (playlistsStatus === 'ready' && !activeId) return <Navigate to="/" replace />;
    if (loadStatus !== 'ready') return <LoadStatusPanel />;
  }
  return <>{children}</>;
}
