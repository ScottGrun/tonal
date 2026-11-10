// Generated record-sleeve art for the invented songs on the landing page. Deterministic from the title.
const PALETTES = [
  ['#2f3e46', '#cf9c6b', '#84a98c', '#e9dcc3'],
  ['#5b3a3a', '#e0b88f', '#a65f4b', '#d9cdb8'],
  ['#27384a', '#d98f6a', '#8fa9b8', '#ece3d0'],
  ['#3d4a3a', '#c9b26b', '#9a6f5a', '#e6e0cc'],
  ['#4a3b52', '#e0a97d', '#8f86a8', '#ebe0d2'],
  ['#2b4c4a', '#e3c7a0', '#b5654f', '#cfd8cc'],
  ['#6b4b2f', '#e8d3a8', '#6f8a78', '#b8573e'],
  ['#35363f', '#c7c0b0', '#c9805d', '#6f8fa0'],
];

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Square abstract cover. Size is set by the parent's CSS. */
export function Cover({ seed, className }: { seed: string; className?: string }) {
  const h = hash(seed);
  const [bg, a, b, c] = PALETTES[h % PALETTES.length];
  const kind = (h >> 4) % 5;
  const j = (h >> 8) % 3; // small offset variation
  let art;
  switch (kind) {
    case 0: // stripes
      art = (
        <>
          <rect y={18 + j * 4} width="100" height="14" fill={a} />
          <rect y={42 + j * 4} width="100" height="14" fill={b} />
          <rect y={66 + j * 4} width="100" height="14" fill={c} />
        </>
      );
      break;
    case 1: // sun over horizon
      art = (
        <>
          <circle cx={50} cy={46 + j * 3} r="26" fill={a} />
          <rect y="62" width="100" height="38" fill={b} />
          <rect y="76" width="100" height="24" fill={c} opacity="0.85" />
        </>
      );
      break;
    case 2: // overlapping circles
      art = (
        <>
          <circle cx={36 + j * 4} cy="42" r="28" fill={a} />
          <circle cx={62} cy={58 - j * 3} r="28" fill={b} opacity="0.85" />
          <circle cx="50" cy="50" r="9" fill={c} />
        </>
      );
      break;
    case 3: // diagonal blocks
      art = (
        <>
          <polygon points="0,100 0,40 60,100" fill={a} />
          <polygon points={`100,0 ${100},${50 + j * 6} ${50 - j * 6},0`} fill={b} />
          <rect x="38" y="38" width="24" height="24" fill={c} transform="rotate(45 50 50)" />
        </>
      );
      break;
    default: // arch and dots
      art = (
        <>
          <path d="M20 100 V54 a30 30 0 0 1 60 0 V100 Z" fill={a} />
          <path d="M34 100 V56 a16 16 0 0 1 32 0 V100 Z" fill={b} />
          <circle cx={80 - j * 4} cy="20" r="7" fill={c} />
        </>
      );
  }
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <rect width="100" height="100" fill={bg} />
      {art}
    </svg>
  );
}
