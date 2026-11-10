const SDK_URL = 'https://sdk.scdn.co/spotify-player.js';

let loading: Promise<void> | null = null;

/** Injects the Web Playback SDK script once, on first use. Rejects if it cannot load. */
export function loadSdk(): Promise<void> {
  if (window.Spotify) return Promise.resolve();
  if (!loading) {
    loading = new Promise<void>((resolve, reject) => {
      window.onSpotifyWebPlaybackSDKReady = () => resolve();
      const el = document.createElement('script');
      el.src = SDK_URL;
      el.async = true;
      el.onerror = () => {
        loading = null;
        el.remove();
        reject(new Error('Could not load the Spotify player'));
      };
      document.head.appendChild(el);
    });
  }
  return loading;
}
