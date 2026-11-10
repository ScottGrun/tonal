import { DEMO_SONGS } from './demo';
import s from './Dimensions.module.css';

// Channel order as DEMO_FADERS. End labels match src/domain/profile.ts SOUND_ROWS.
const DIMENSIONS = [
  { name: 'Tempo', unit: 'BPM', low: 'Slow', high: 'Fast', text: 'How fast the beat is, in beats per minute.' },
  { name: 'Key', unit: 'Camelot', low: '1', high: '12', text: 'The musical key, numbered on the Camelot wheel DJs use. Neighbours mix smoothly.' },
  { name: 'Energy', unit: 'of 100', low: 'Calm', high: 'Intense', text: 'How busy, loud and forceful a song feels.' },
  { name: 'Danceability', unit: 'of 100', low: 'Loose', high: 'Danceable', text: 'How steady and regular the rhythm is.' },
  { name: 'Mood', unit: 'dark → bright', low: 'Dark', high: 'Bright', text: 'Tense or sad songs read dark; cheerful ones read bright.' },
  { name: 'Acousticness', unit: 'of 100', low: 'Electronic', high: 'Acoustic', text: 'Played on acoustic instruments, or built electronically.' },
  { name: 'Loudness', unit: 'dB', low: 'Quiet', high: 'Loud', text: 'Average level of the recording. Closer to 0 dB is louder.' },
  { name: 'Instrumental', unit: 'of 100', low: 'Vocals', high: 'Instrumental', text: 'How little singing there is.' },
];

const W = 600;

function strip(c: number): string {
  let d = '';
  for (const song of DEMO_SONGS) d += `M${(song[c] * W).toFixed(1)} 0v14`;
  return d;
}

export function Dimensions() {
  return (
    <ol className={s.list}>
      {DIMENSIONS.map((d, i) => (
        <li key={d.name} className={s.item}>
          <div className={s.top}>
            <span className={s.num}>{String(i + 1).padStart(2, '0')}</span>
            <span className={s.unit}>{d.unit}</span>
          </div>
          <h3 className={s.name}>{d.name}</h3>
          <p className={s.text}>{d.text}</p>
          <svg className={s.strip} viewBox={`0 0 ${W} 14`} preserveAspectRatio="none" aria-hidden="true">
            <path d={strip(i)} />
          </svg>
          <div className={s.ends}>
            <span>{d.low}</span>
            <span aria-hidden="true">→</span>
            <span>{d.high}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}
