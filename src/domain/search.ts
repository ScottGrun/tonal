interface Searchable {
  title: string;
  artists: string[];
  album?: string | null;
}

/** Case-insensitive substring match on title, artists and album (when present). Blank query matches all. */
export function matchesSearch(t: Searchable, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    t.title.toLowerCase().includes(q) ||
    t.artists.some((a) => a.toLowerCase().includes(q)) ||
    (t.album ?? '').toLowerCase().includes(q)
  );
}

export const filterBySearch = <T extends Searchable>(tracks: T[], query: string): T[] =>
  query.trim() ? tracks.filter((t) => matchesSearch(t, query)) : tracks;
