// DEV-ONLY: renders the real main screen against fake data. Registered only when import.meta.env.DEV.
import { useEffect, useLayoutEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { extents, scaleFor } from '../domain';
import { buildMock } from './mockData';
import { getVisibleTracks, useStore } from '../state/store';
import { usePlayer, type PlayerTrack } from '../player/store';
import MainScreen from '../ui/MainScreen';

let timer: ReturnType<typeof setInterval> | null = null;

function installPlayerStubs() {
  const toPT = (t: PlayerTrack): PlayerTrack => ({
    id: t.id, uri: t.uri, title: t.title, artists: t.artists, albumArt: t.albumArt, durationMs: t.durationMs,
  });
  const stop = () => {
    if (timer) clearInterval(timer);
    timer = null;
  };
  const run = () => {
    stop();
    timer = setInterval(() => {
      const { paused, positionMs, durationMs } = usePlayer.getState();
      if (paused) return;
      const pos = positionMs + 250;
      if (durationMs && pos >= durationMs) {
        usePlayer.setState({ positionMs: durationMs, paused: true });
        stop();
      } else usePlayer.setState({ positionMs: pos });
    }, 250);
  };
  const start = (t: PlayerTrack, pos = 0) => {
    usePlayer.setState({
      track: toPT(t), currentTrackId: t.id, durationMs: t.durationMs, positionMs: pos, paused: false, status: 'ready',
    });
    run();
  };
  const walk = (d: number) => {
    const { track, positionMs } = usePlayer.getState();
    const q = getVisibleTracks();
    const i = track ? q.findIndex((t) => t.id === track.id) : -1;
    if (d < 0 && positionMs > 3000 && track) return start(track);
    const nt = q[i + d];
    if (nt) start(nt);
  };
  usePlayer.setState({
    toggle: async (t) => {
      const cur = usePlayer.getState();
      if (cur.track?.id === t.id) {
        usePlayer.setState({ paused: !cur.paused });
        if (cur.paused) run();
      } else start(t);
    },
    pause: () => usePlayer.setState({ paused: true }),
    next: async () => walk(1),
    previous: async () => walk(-1),
    seek: (ms) => usePlayer.setState({ positionMs: ms }),
    shutdown: () => {
      stop();
      usePlayer.setState({ track: null, currentTrackId: null, paused: true, positionMs: 0 });
    },
  });
  return start;
}

export default function MockPage() {
  const [params] = useSearchParams();
  const n = Math.max(1, Math.min(5000, Number(params.get('n')) || 300));
  const withPlayer = params.get('player') === '1';

  const [tracks, setTracks] = useState<ReturnType<typeof buildMock>['tracks'] | null>(null);

  // Seed after render (stores have live subscribers, e.g. the player bar), then mount the screen.
  useLayoutEffect(() => {
    const { raw, tracks } = buildMock(n);
    const ext = extents(tracks);
    const info = (...a: unknown[]) => console.info('[mock]', ...a);
    useStore.setState({
      user: { id: 'mock-user', displayName: 'Mock User' },
      playlists: [{ id: 'mock-playlist', name: 'Mock Playlist', imageUrl: null, trackCount: raw.length }],
      playlistsStatus: 'ready',
      activePlaylistId: 'mock-playlist',
      tracks,
      scale: scaleFor(tracks.flatMap((t) => (t.features ? [t.features] : []))),
      loadStatus: 'ready',
      loadProgress: null,
      loadArt: [],
      error: null,
      ranges: ext,
      playlistExtents: ext,
      referenceTrackId: null,
      sortKey: 'index',
      searchQuery: '',
      filterTab: 'sound',
      excluded: new Set(),
      genreFilter: { keep: [], drop: [], mode: 'any' },
      newPlaylistName: 'Mock Playlist (tuned)',
      saveStatus: 'idle',
      init: async () => null,
      openPlaylist: async (id) => info('openPlaylist', id),
      save: async () => info('save'),
      signOut: () => info('signOut'),
      skipGapFill: () => {},
    });
    setTracks(tracks);
  }, [n]);

  // Player state is touched after render so the bar never updates mid-render.
  useEffect(() => {
    if (!tracks) return;
    const start = installPlayerStubs();
    if (withPlayer) start(tracks[3] ?? tracks[0], 30_000);
  }, [tracks, withPlayer]);

  return tracks ? <MainScreen /> : null;
}
