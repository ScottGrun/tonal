import { describe, expect, it } from 'vitest';
import { filterBySearch, matchesSearch } from './search';

const t = { title: 'Midnight City', artists: ['M83', 'Other Guy'], album: 'Hurry Up' };

describe('matchesSearch', () => {
  it('matches title, artist and album case-insensitively', () => {
    expect(matchesSearch(t, 'midnight')).toBe(true);
    expect(matchesSearch(t, 'OTHER')).toBe(true);
    expect(matchesSearch(t, 'hurry')).toBe(true);
    expect(matchesSearch(t, 'zzz')).toBe(false);
  });
  it('blank query matches everything and missing album is fine', () => {
    expect(matchesSearch({ title: 'a', artists: [] }, '  ')).toBe(true);
    expect(matchesSearch({ title: 'a', artists: [] }, 'b')).toBe(false);
  });
  it('filterBySearch returns the same array for a blank query', () => {
    const arr = [t];
    expect(filterBySearch(arr, '')).toBe(arr);
    expect(filterBySearch(arr, 'nope')).toEqual([]);
  });
});
