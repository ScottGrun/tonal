import { Cover } from './Cover';
import s from './ProfileDemo.module.css';

// Made-up songs. Summary, chips and values are what src/domain/profile.ts would produce for them.
const HOW = [
  { label: 'Energy', low: 'Calm', high: 'Intense', v: 52, shown: '52' },
  { label: 'Danceability', low: 'Loose', high: 'Danceable', v: 64, shown: '64' },
  { label: 'Mood', low: 'Dark', high: 'Bright', v: 42, shown: '42' },
  { label: 'Acousticness', low: 'Electronic', high: 'Acoustic', v: 38, shown: '38' },
  { label: 'Loudness', low: 'Quiet', high: 'Loud', v: 60, shown: '−8' },
  { label: 'Instrumental', low: 'Vocals', high: 'Instrumental', v: 10, shown: '10' },
];

const SIMILAR = [
  { title: 'Glass Harbour', artist: 'The Quiet Arms', m: 94, chips: ['Same key', '±2 BPM', 'Same mood'] },
  { title: 'Night Bus Home', artist: 'Mara Lune', m: 89, chips: ['Harmonic key', '±3 BPM', 'Similar energy'] },
  { title: 'Paper Lanterns', artist: 'Field Day Club', m: 83, chips: ['Same key', 'Same texture'] },
  { title: 'Undertow', artist: 'Kestrel & Vane', m: 78, chips: ['Harmonic key', 'Same tempo'] },
];

/** Decorative copy of a sound profile page: hero card, six bars, and the closest matches. */
export function ProfileDemo() {
  return (
    <div className={s.frame} aria-hidden="true">
      <div className={s.left}>
        <div className={s.hero}>
          <div className={s.heroTop}>
            <Cover seed="Low Tide" className={s.heroCover} />
            <div className={s.heroText}>
              <div className={s.eyebrow}>SOUND PROFILE</div>
              <div className={s.title}>Low Tide</div>
              <div className={s.artist}>Marlow Fen</div>
            </div>
          </div>
          <p className={s.summary}>Mid-tempo and a little sad. Half electronic, half acoustic, with the vocals up front.</p>
          <div className={s.stats}>
            <div>
              <div className={s.big}>104</div>
              <div className={s.caption}>BPM · Mid-tempo</div>
            </div>
            <div>
              <div className={s.big}>8A</div>
              <div className={s.caption}>A minor</div>
            </div>
          </div>
        </div>
        <div className={s.how}>
          <div className={s.howEyebrow}>HOW IT SOUNDS</div>
          {HOW.map((r) => (
            <div key={r.label} className={s.row}>
              <div className={s.label}>{r.label}</div>
              <div>
                <div className={s.track}>
                  <div className={s.fill} style={{ width: `${r.v}%` }} />
                </div>
                <div className={s.ends}>
                  <span>{r.low}</span>
                  <span>{r.high}</span>
                </div>
              </div>
              <div className={s.value}>{r.shown}</div>
            </div>
          ))}
        </div>
      </div>
      <div className={s.right}>
        <div className={s.rhead}>
          <span className={s.rtitle}>SOUNDS LIKE THIS</span>
          <span className={s.rcount}>7 songs</span>
        </div>
        {SIMILAR.map((t) => (
          <div key={t.title} className={s.item}>
            <div className={s.itemTop}>
              <Cover seed={t.title} className={s.cover} />
              <div className={s.itemMain}>
                <div className={s.itemTitle}>{t.title}</div>
                <div className={s.itemMeta}>{t.artist}</div>
              </div>
              <div className={s.pct}>
                {t.m}%
                <span className={s.pbar}>
                  <span className={s.pfill} style={{ width: `${t.m}%` }} />
                </span>
              </div>
            </div>
            <div className={s.chips}>
              {t.chips.map((c) => (
                <span key={c} className={s.chip}>
                  {c}
                </span>
              ))}
            </div>
          </div>
        ))}
        <div className={s.menu}>
          <div className={s.menuTitle}>Undertow</div>
          <div className={s.menuItem}>▶ Play</div>
          <div className={`${s.menuItem} ${s.menuOn}`}>
            <span className={s.dot}>●</span> Use as reference
          </div>
          <div className={s.menuItem}>View sound profile</div>
          <div className={s.menuItem}>Remove from new playlist</div>
        </div>
      </div>
    </div>
  );
}
