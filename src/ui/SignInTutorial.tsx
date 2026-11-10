import type { ReactNode } from 'react';
import s from './SignInTutorial.module.css';

// Deterministic song tick positions (percent from top) per mini fader.
const FADERS: { ticks: number[]; dur: number; delay: number }[] = [
  { ticks: [6, 12, 19, 26, 31, 38, 44, 49, 55, 63, 70, 78, 85, 92], dur: 7, delay: 0 },
  { ticks: [4, 10, 16, 23, 29, 35, 41, 52, 58, 66, 72, 81, 88, 95], dur: 9, delay: -3 },
  { ticks: [8, 14, 21, 27, 33, 40, 46, 53, 60, 67, 74, 83, 90], dur: 8, delay: -5 },
];

const ROWS = [
  { w: 62, m: 96 },
  { w: 48, m: 91 },
  { w: 56, m: 84 },
];

function Step({ n, caption, children }: { n: number; caption: string; children: ReactNode }) {
  return (
    <li className={s.step}>
      <div className={s.card}>
        <div className={s.art} aria-hidden="true">
          {children}
        </div>
      </div>
      <div className={s.cap}>
        <span className={s.num}>{String(n).padStart(2, '0')}</span>
        <p className={s.text}>{caption}</p>
      </div>
    </li>
  );
}

export function SignInTutorial() {
  return (
    <section className={s.section} aria-labelledby="how-it-works">
      <h2 id="how-it-works" className={s.eyebrow}>
        How it works
      </h2>
      <ol className={s.steps}>
        <Step n={1} caption="Pick a playlist.">
          <div className={s.tiles}>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className={s.tileWrap}>
                <span className={`${s.tile} ${i === 1 ? s.tileHot : ''}`} />
                <span className={s.nameBar} style={{ width: `${[70, 55, 80, 60][i]}%` }} />
              </div>
            ))}
          </div>
        </Step>
        <Step n={2} caption="Drag the faders. Only songs inside the range make the cut.">
          <div className={s.faders}>
            {FADERS.map((f, i) => (
              <div
                key={i}
                className={s.fader}
                style={{ ['--dur' as string]: `${f.dur}s`, ['--delay' as string]: `${f.delay}s` }}
              >
                <span className={s.groove} />
                <div className={s.ticks}>
                  {f.ticks.map((t) => (
                    <span key={t} className={s.tick} style={{ top: `${t}%` }} />
                  ))}
                </div>
                <div className={`${s.ticks} ${s.ticksIn}`}>
                  {f.ticks.map((t) => (
                    <span key={t} className={s.tick} style={{ top: `${t}%` }} />
                  ))}
                </div>
                <div className={s.band}>
                  <span className={`${s.handle} ${s.max}`}>MAX</span>
                  <span className={`${s.handle} ${s.min}`}>MIN</span>
                </div>
              </div>
            ))}
          </div>
        </Step>
        <Step n={3} caption="Find more like it, then save.">
          <div className={s.match}>
            <div className={s.mid}>
              <div className={s.menu}>
                <div className={s.menuItem}>
                  <span className={s.dot}>●</span> Use as reference
                </div>
                <div className={`${s.menuItem} ${s.menuMuted}`}>Add to queue</div>
                <div className={`${s.menuItem} ${s.menuMuted}`}>Hide track</div>
              </div>
              <div className={s.rows}>
                {ROWS.map((r) => (
                  <div key={r.m} className={s.row}>
                    <span className={s.nameBar} style={{ width: `${r.w}%` }} />
                    <span className={s.pct}>{r.m}%</span>
                  </div>
                ))}
              </div>
            </div>
            <span className={s.save}>Save to Spotify</span>
          </div>
        </Step>
      </ol>
    </section>
  );
}
