import { useStore } from '../state/store';
import Banner from './Banner';
import { LoadStatusPanel } from './LoadStatus';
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
  } else if (loadStatus === 'loading' || loadStatus === 'error' || playlistsStatus !== 'ready') {
    body = <LoadStatusPanel />;
  } else {
    body = (
      <div className={s.empty}>
        {activeId ? null : 'Pick a playlist from the menu above to start tuning it.'}
      </div>
    );
  }

  return (
    <div className={s.screen}>
      <TopBar left={<PlaylistPicker />} />
      {body}
    </div>
  );
}
