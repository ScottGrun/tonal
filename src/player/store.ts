import { create } from 'zustand';
import { getAccessToken, hasPlaybackScopes, isLoggedIn } from '../spotify/auth';
import { ENDPOINTS, SpotifyApiError, request } from '../spotify/api';
import { loadSdk } from './sdk';

export type PlayerStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'unsupported'
  | 'premium-required'
  | 'needs-reauth'
  | 'error';

export interface PlayerTrack {
  id: string;
  uri: string;
  title: string;
  artists: string[];
  albumArt: string | null;
  durationMs: number;
}

interface PlayerState {
  status: PlayerStatus;
  track: PlayerTrack | null;
  currentTrackId: string | null;
  paused: boolean;
  positionMs: number;
  durationMs: number;
  toggle: (track: PlayerTrack) => Promise<void>;
  /** Start the next / previous track of the queue (see setQueueProvider). */
  next: () => Promise<void>;
  previous: () => Promise<void>;
  pause: () => void;
  seek: (ms: number) => void;
  shutdown: () => void;
  /** 0..1, persisted; survives shutdown. */
  volume: number;
  setVolume: (v: number) => void;
}

const VOLUME_KEY = 'tonal:volume';
const loadVolume = () => {
  const v = Number(localStorage.getItem(VOLUME_KEY));
  return localStorage.getItem(VOLUME_KEY) !== null && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.8;
};

/** Play order, supplied by the UI layer (the table as shown). Read on demand so it is never stale. */
let queueProvider: (() => PlayerTrack[]) | null = null;
export const setQueueProvider = (fn: (() => PlayerTrack[]) | null) => {
  queueProvider = fn;
};
const getQueue = () => queueProvider?.() ?? [];

const initial = {
  status: 'idle' as PlayerStatus,
  track: null,
  currentTrackId: null,
  paused: true,
  positionMs: 0,
  durationMs: 0,
};

const TICK_MS = 250;
const DEVICE_WAIT_MS = 15_000;
const PLAY_RETRIES = 5;
const PLAY_RETRY_MS = 400;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Module-level mutable state (not rendered, so it lives outside the store).
let player: Spotify.Player | null = null;
let deviceId: string | null = null;
let initPromise: Promise<boolean> | null = null;
let epoch = 0; // bumped by shutdown(); invalidates in-flight init
let seq = 0; // bumped per play request; invalidates superseded requests
let endedSeq = -1; // play request whose natural end was already handled (one end, one advance)
let pendingId: string | null = null; // track a play request is starting, until the SDK confirms it
let waiters: ((id: string | null) => void)[] = [];
let anchor = { pos: 0, at: 0 };
let ticker: ReturnType<typeof setInterval> | null = null;

function waitDevice(): Promise<string | null> {
  if (deviceId) return Promise.resolve(deviceId);
  return new Promise((resolve) => {
    const done = (id: string | null) => {
      clearTimeout(timer);
      resolve(id);
    };
    const timer = setTimeout(() => {
      waiters = waiters.filter((w) => w !== done);
      resolve(null);
    }, DEVICE_WAIT_MS);
    waiters.push(done);
  });
}

function flushWaiters(id: string | null) {
  const ws = waiters;
  waiters = [];
  ws.forEach((w) => w(id));
}

function stopTicker() {
  if (ticker) clearInterval(ticker);
  ticker = null;
}

function startTicker(set: (p: Partial<PlayerState>) => void, get: () => PlayerState) {
  stopTicker();
  ticker = setInterval(() => {
    const { durationMs, paused } = get();
    if (paused) return stopTicker();
    const pos = anchor.pos + (performance.now() - anchor.at);
    set({ positionMs: durationMs ? Math.min(pos, durationMs) : pos });
  }, TICK_MS);
}

function dropPlayer() {
  const p = player;
  player = null;
  deviceId = null;
  flushWaiters(null);
  if (p) {
    try {
      p.disconnect();
    } catch {
      /* ignore */
    }
  }
}

function toPlayerTrack(t: Spotify.Track): PlayerTrack {
  return {
    id: t.linked_from?.id ?? t.id ?? t.uri,
    uri: t.uri,
    title: t.name,
    artists: t.artists.map((a) => a.name),
    albumArt: t.album.images[t.album.images.length - 1]?.url ?? null,
    durationMs: t.duration_ms ?? 0,
  };
}

export const usePlayer = create<PlayerState>((set, get) => {
  const fail = (status: PlayerStatus) => {
    pendingId = null;
    stopTicker();
    set({ status, paused: true });
  };
  /** Connection-level failure: drop the player so a later request starts fresh. */
  const failAndDrop = (status: PlayerStatus) => {
    dropPlayer();
    fail(status);
  };

  const onState = (s: Spotify.PlaybackState | null) => {
    if (!s) {
      // This device is no longer the active one.
      stopTicker();
      set({ paused: true });
      return;
    }
    const cur = toPlayerTrack(s.track_window.current_track);
    if (pendingId) {
      // Ignore trailing events from the previous track while a new one is starting.
      if (cur.id !== pendingId) return;
      pendingId = null;
    }
    const prev = get();
    // Natural end: the SDK reports paused at position 0 with the track in its own history.
    const ended =
      s.paused &&
      s.position === 0 &&
      !prev.paused &&
      prev.currentTrackId === cur.id &&
      s.track_window.previous_tracks.some((t) => (t.linked_from?.id ?? t.id ?? t.uri) === cur.id);
    if (ended && endedSeq !== seq) {
      endedSeq = seq;
      stopTicker();
      set({ paused: true, positionMs: 0 });
      void get().next();
      return;
    }
    const duration = s.duration || cur.durationMs || prev.durationMs;
    anchor = { pos: s.position, at: performance.now() };
    set({
      track: prev.track?.id === cur.id ? prev.track : cur,
      currentTrackId: cur.id,
      paused: s.paused,
      positionMs: s.position,
      durationMs: duration,
    });
    if (s.paused) stopTicker();
    else startTicker(set, get);
  };

  const ensurePlayer = (): Promise<boolean> => {
    if (player) return Promise.resolve(true);
    if (initPromise) return initPromise;
    const my = epoch;
    initPromise = (async () => {
      set({ status: 'loading' });
      try {
        await loadSdk();
      } catch {
        if (my === epoch) fail('error');
        return false;
      }
      if (my !== epoch) return false;
      if (!window.Spotify) {
        fail('unsupported');
        return false;
      }
      const p = new window.Spotify.Player({
        name: 'TONAL',
        volume: get().volume,
        getOAuthToken: (cb) => {
          // An empty token makes the SDK raise authentication_error, which maps to needs-reauth.
          getAccessToken().then(
            (t) => cb(t || ''),
            () => cb(''),
          );
        },
      });
      p.addListener('ready', ({ device_id }) => {
        if (player !== p) return;
        deviceId = device_id;
        if (get().status === 'loading') set({ status: 'ready' });
        flushWaiters(device_id);
      });
      p.addListener('not_ready', () => {
        if (player === p) deviceId = null;
      });
      p.addListener('player_state_changed', (s) => {
        if (player === p) onState(s);
      });
      p.addListener('initialization_error', () => player === p && failAndDrop('unsupported'));
      p.addListener('authentication_error', () => player === p && failAndDrop('needs-reauth'));
      p.addListener('account_error', () => player === p && failAndDrop('premium-required'));
      p.addListener('playback_error', () => {
        if (player !== p) return;
        pendingId = null;
        stopTicker();
        set({ paused: true });
      });
      player = p;
      p.activateElement().catch(() => {});
      let ok = false;
      try {
        ok = await p.connect();
      } catch {
        ok = false;
      }
      if (my !== epoch || player !== p) return false; // shut down, or failed via an error event
      if (!ok) {
        failAndDrop('error');
        return false;
      }
      return true;
    })().finally(() => {
      initPromise = null;
    });
    return initPromise;
  };

  const startPlayback = async (dev: string, uri: string, mySeq: number) => {
    for (let attempt = 0; ; attempt++) {
      try {
        await request<void>(ENDPOINTS.startPlayback, {
          method: 'PUT',
          query: { device_id: dev },
          body: { uris: [uri] },
        });
        return;
      } catch (e) {
        // The device can take a moment to register with Spotify after `ready`.
        if (e instanceof SpotifyApiError && e.status === 404 && attempt < PLAY_RETRIES) {
          await sleep(PLAY_RETRY_MS);
          if (mySeq !== seq) return;
          continue;
        }
        throw e;
      }
    }
  };

  return {
    ...initial,
    volume: loadVolume(),

    setVolume(v) {
      const volume = Math.min(1, Math.max(0, v));
      set({ volume });
      localStorage.setItem(VOLUME_KEY, String(volume));
      player?.setVolume(volume).catch(() => {});
    },

    async toggle(track) {
      const st = get();
      if (st.status === 'premium-required' || st.status === 'unsupported') return;
      if (!isLoggedIn() || !hasPlaybackScopes()) {
        set({ status: 'needs-reauth' });
        return;
      }
      if (pendingId === track.id) return; // double click while this track is starting
      player?.activateElement().catch(() => {}); // inside the user gesture

      if (st.currentTrackId === track.id && player && deviceId && st.status === 'ready') {
        const ended =
          st.paused && (st.positionMs <= 0 || (st.durationMs > 0 && st.positionMs >= st.durationMs - 500));
        if (!ended) {
          player.togglePlay().catch(() => {});
          return;
        }
      }

      const my = ++seq;
      pendingId = track.id;
      stopTicker();
      anchor = { pos: 0, at: performance.now() };
      set({
        track,
        currentTrackId: track.id,
        paused: false,
        positionMs: 0,
        durationMs: track.durationMs,
      });
      try {
        if (!(await ensurePlayer())) {
          if (my === seq) pendingId = null;
          return;
        }
        if (my !== seq) return;
        const dev = await waitDevice();
        if (my !== seq) return;
        if (!dev) throw new Error('Player device did not register');
        await startPlayback(dev, track.uri, my);
        if (my !== seq) return;
        if (get().status === 'error') set({ status: 'ready' });
        // player_state_changed events take over from here.
      } catch (e) {
        if (my !== seq) return;
        if (e instanceof SpotifyApiError && e.status === 401) fail('needs-reauth');
        else if (e instanceof SpotifyApiError && e.status === 403 && /premium/i.test(e.message)) {
          failAndDrop('premium-required');
        } else fail('error');
      }
    },

    async next() {
      const q = getQueue();
      const i = q.findIndex((t) => t.id === get().currentTrackId);
      // Not in the queue (e.g. filtered out): start from the top.
      const target = i < 0 ? q[0] : q[i + 1];
      if (target) await get().toggle(target);
    },

    async previous() {
      const st = get();
      if (st.positionMs > 3000) return get().seek(0);
      const q = getQueue();
      const i = q.findIndex((t) => t.id === st.currentTrackId);
      if (i > 0) await get().toggle(q[i - 1]);
    },

    pause() {
      player?.pause().catch(() => {});
    },

    seek(ms) {
      const { durationMs } = get();
      const pos = Math.max(0, durationMs ? Math.min(ms, durationMs) : ms);
      anchor = { pos, at: performance.now() };
      set({ positionMs: pos });
      player?.seek(pos).catch(() => {});
    },

    shutdown() {
      epoch++;
      seq++;
      pendingId = null;
      stopTicker();
      const p = player;
      if (p) p.pause().catch(() => {});
      dropPlayer();
      initPromise = null;
      set({ ...initial });
    },
  };
});
