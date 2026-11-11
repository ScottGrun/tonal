// Minimal typings for the parts of the Spotify Web Playback SDK that TONAL uses.
declare namespace Spotify {
  interface PlayerInit {
    name: string;
    getOAuthToken: (cb: (token: string) => void) => void;
    volume?: number;
  }
  interface Track {
    id: string | null;
    uri: string;
    name: string;
    duration_ms?: number;
    artists: { name: string }[];
    album: { name: string; images: { url: string }[] };
    linked_from?: { id: string | null; uri: string | null };
  }
  interface PlaybackState {
    paused: boolean;
    position: number;
    duration: number;
    track_window: { current_track: Track; previous_tracks: Track[] };
  }
  interface WebPlaybackInstance {
    device_id: string;
  }
  interface WebPlaybackError {
    message: string;
  }
  type ErrorEvent = 'initialization_error' | 'authentication_error' | 'account_error' | 'playback_error';
  class Player {
    constructor(init: PlayerInit);
    connect(): Promise<boolean>;
    disconnect(): void;
    pause(): Promise<void>;
    resume(): Promise<void>;
    togglePlay(): Promise<void>;
    seek(positionMs: number): Promise<void>;
    setVolume(volume: number): Promise<void>;
    activateElement(): Promise<void>;
    addListener(event: 'ready' | 'not_ready', cb: (d: WebPlaybackInstance) => void): boolean;
    addListener(event: 'player_state_changed', cb: (s: PlaybackState | null) => void): boolean;
    addListener(event: ErrorEvent, cb: (e: WebPlaybackError) => void): boolean;
    removeListener(event: string): boolean;
  }
}

interface Window {
  Spotify?: typeof Spotify;
  onSpotifyWebPlaybackSDKReady?: () => void;
}
