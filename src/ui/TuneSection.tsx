import { useRef, type KeyboardEvent } from 'react';
import { CHANNELS } from '../domain';
import { useStore } from '../state/store';
import Fader from './Fader';
import GenrePanel from './GenrePanel';
import Visualizer from './viz/Visualizer';
import s from './TuneSection.module.css';

const TABS = [
  { id: 'sound', label: 'SOUND' },
  { id: 'genre', label: 'GENRE' },
  { id: 'viz', label: 'VIZ' },
] as const;

export default function TuneSection() {
  const resetRanges = useStore((st) => st.resetRanges);
  const tab = useStore((st) => st.filterTab);
  const setTab = useStore((st) => st.setFilterTab);
  const refine = useStore((st) => st.refine);
  const setRefine = useStore((st) => st.setRefine);
  const keys = useRef<Record<string, HTMLButtonElement | null>>({});

  const onKey = (e: KeyboardEvent) => {
    const i = TABS.findIndex((t) => t.id === tab);
    let n = i;
    if (e.key === 'ArrowRight') n = (i + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') n = (i + TABS.length - 1) % TABS.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = TABS.length - 1;
    else return;
    e.preventDefault();
    setTab(TABS[n].id);
    keys.current[TABS[n].id]?.focus();
  };

  return (
    <section>
      <div className={s.head}>
        <div className={s.tray} role="tablist" aria-label="Filter by" onKeyDown={onKey}>
          {TABS.map((t) => (
            <button
              key={t.id}
              ref={(el) => {
                keys.current[t.id] = el;
              }}
              type="button"
              role="tab"
              id={`tune-tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`tune-panel-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              className={s.key}
              onClick={() => setTab(t.id)}
            >
              <span className={s.led} aria-hidden="true" />
              {t.label}
            </button>
          ))}
          <button
            type="button"
            className={s.refine}
            aria-pressed={refine}
            title="Each tab filters only the tracks the other tab kept; the rest are hidden"
            onClick={() => setRefine(!refine)}
          >
            REFINE
          </button>
        </div>
        <button className={s.reset} onClick={resetRanges}>
          Reset to full playlist
        </button>
      </div>
      <div role="tabpanel" id={`tune-panel-${tab}`} aria-labelledby={`tune-tab-${tab}`}>
        {tab === 'genre' ? (
          <GenrePanel />
        ) : (
          // Faders stay mounted (hidden under VIZ) so the panel keeps exactly the fader bank's size.
          <div className={s.stack}>
            <div className={s.grid} style={tab === 'viz' ? { visibility: 'hidden' } : undefined} inert={tab === 'viz'}>
              {CHANNELS.map((c) => (
                <Fader key={c} channel={c} />
              ))}
            </div>
            {tab === 'viz' && (
              <div className={s.vizSlot}>
                <Visualizer />
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
