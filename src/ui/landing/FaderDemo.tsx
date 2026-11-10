import { useEffect, useRef, type CSSProperties } from 'react';
import { countPassing, demoLabel, DEMO_FADERS, DEMO_SIZE, DEMO_SONGS, rangesAt } from './demo';
import s from './FaderDemo.module.css';

/** Fader area height in px; must match --H in FaderDemo.module.css. */
const H = 196;

/** One SVG path of 1px ticks, one per song, at whole-pixel rows so they render crisply. */
function tickPath(c: number): string {
  let d = '';
  for (const song of DEMO_SONGS) d += `M14 ${Math.round((1 - song[c]) * (H - 1)) + 0.5}h16`;
  return d;
}

const PATHS = DEMO_FADERS.map((_, c) => tickPath(c));
const START = rangesAt(0);

/** Snap a px offset to whole device pixels so edges do not shimmer. */
const snap = (v: number) => {
  const dpr = window.devicePixelRatio || 1;
  return Math.round(v * dpr) / dpr;
};

/**
 * Decorative, live-feeling copy of the tune section: eight faders over a made-up playlist whose
 * ranges drift slowly. One rAF loop writes CSS variables and text directly; React renders once.
 * Paused offscreen, in hidden tabs, and entirely off under prefers-reduced-motion.
 */
export function FaderDemo() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const cards = Array.from(el.querySelectorAll<HTMLElement>('[data-fader]'));
    const values = cards.map((c) => c.querySelector<HTMLElement>('[data-value]')!);
    const countEl = el.querySelector<HTMLElement>('[data-count]')!;
    const labels = values.map((v) => v.textContent ?? '');
    let count = countEl.textContent ?? '';

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let inView = false;
    let raf = 0;
    let last: number | null = null;
    let t = 0; // seconds of animation time; only advances while running

    const frame = (now: number) => {
      if (last !== null) t += Math.min(0.1, (now - last) / 1000);
      last = now;
      const ranges = rangesAt(t);
      for (let i = 0; i < cards.length; i++) {
        const [lo, hi] = ranges[i];
        cards[i].style.setProperty('--hy', `${snap((1 - hi) * H)}px`);
        cards[i].style.setProperty('--ly', `${snap((1 - lo) * H)}px`);
        const text = demoLabel(DEMO_FADERS[i], lo, hi);
        if (text !== labels[i]) values[i].textContent = labels[i] = text;
      }
      const n = String(countPassing(ranges));
      if (n !== count) countEl.textContent = count = n;
      raf = requestAnimationFrame(frame);
    };

    const sync = () => {
      const run = inView && !document.hidden && !motion.matches;
      if (run && !raf) {
        last = null;
        raf = requestAnimationFrame(frame);
      } else if (!run && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    const io = new IntersectionObserver((entries) => {
      inView = entries[entries.length - 1].isIntersecting;
      sync();
    });
    io.observe(el);
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', sync);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      motion.removeEventListener('change', sync);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={root} className={s.frame} aria-hidden="true">
      <div className={s.head}>
        <span className={s.eyebrow}>TUNE · each tick is a song in the playlist</span>
        <span className={s.count}>
          <b data-count>{countPassing(START)}</b> of {DEMO_SIZE} songs
        </span>
      </div>
      <div className={s.grid}>
        {DEMO_FADERS.map((f, i) => {
          const [lo, hi] = START[i];
          return (
            <div
              key={f.label}
              className={s.card}
              data-fader
              style={{ '--hy': `${snap((1 - hi) * H)}px`, '--ly': `${snap((1 - lo) * H)}px` } as CSSProperties}
            >
              <div className={s.name}>{f.label}</div>
              <div className={s.value} data-value>
                {demoLabel(f, lo, hi)}
              </div>
              <div className={s.unit}>{f.unit}</div>
              <div className={s.area}>
                <span className={s.groove} />
                <span className={s.band} />
                <svg className={s.ticks} width="44" height={H}>
                  <path d={PATHS[i]} />
                </svg>
                <svg className={`${s.ticks} ${s.bright}`} width="44" height={H}>
                  <path d={PATHS[i]} />
                </svg>
                <span className={`${s.handle} ${s.max}`}>MAX</span>
                <span className={`${s.handle} ${s.min}`}>MIN</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
