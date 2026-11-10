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
