import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useStore } from '../state/store';
import Banner from './Banner';
import { LoadStatusPanel } from './LoadStatus';
import PlaylistGrid from './PlaylistGrid';
import PlaylistPicker from './PlaylistPicker';
import { TopBar } from './TopBar';
import TrackTable from './TrackTable';
import TuneSection from './TuneSection';
import s from './MainScreen.module.css';

export default function MainScreen() {
  const loadStatus = useStore((st) => st.loadStatus);
  const playlistsStatus = useStore((st) => st.playlistsStatus);
  const activeId = useStore((st) => st.activePlaylistId);
  const { playlistId: urlId } = useParams();

  // The URL is the source of truth: /playlist/:id opens that playlist, / shows the grid.
  useEffect(() => {
    if (playlistsStatus !== 'ready') return;
    const st = useStore.getState();
    if (urlId && urlId !== st.activePlaylistId) void st.openPlaylist(urlId);
    else if (!urlId && st.activePlaylistId) st.closePlaylist();
  }, [urlId, playlistsStatus]);

  let body;
  if (loadStatus === 'ready') {
    body = (
      <div className={s.content}>
        <Banner />
        <TuneSection />
        <TrackTable />
      </div>
    );
  } else if (loadStatus === 'loading' || loadStatus === 'error') {
    body = <LoadStatusPanel />;
  } else if (activeId && playlistsStatus !== 'ready') {
    body = <LoadStatusPanel />;
  } else {
    body = <PlaylistGrid />;
  }

  return (
    <div className={`${s.screen} ${loadStatus === 'ready' ? s.tuning : ''}`}>
      <TopBar left={<PlaylistPicker />} />
      {body}
    </div>
  );
}
