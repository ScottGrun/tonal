import { CHANNELS } from '../domain';
import { useStore } from '../state/store';
import Fader from './Fader';
import s from './TuneSection.module.css';

export default function TuneSection() {
  const resetRanges = useStore((st) => st.resetRanges);
  return (
    <section>
      <div className={s.head}>
        <div className={s.eyebrow}>TUNE · each tick is a song in the playlist</div>
        <button className={s.reset} onClick={resetRanges}>
          Reset to full playlist
        </button>
      </div>
      <div className={s.grid}>
        {CHANNELS.map((c) => (
          <Fader key={c} channel={c} />
        ))}
      </div>
    </section>
  );
}
