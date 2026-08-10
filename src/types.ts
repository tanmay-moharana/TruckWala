export type Track = {
  id: string;
  youtubeId: string;
  title: string;
  artist: string;
  cover?: string | null;
  /** Chapter start within the YouTube video (seconds) */
  start?: number;
  /** Chapter end within the YouTube video (seconds) */
  end?: number;
  /**
   * Spotify track URI (`spotify:track:<id>`) or an open.spotify.com track URL.
   * Null until filled in — see `scripts/fetch-spotify.mjs`. Tracks without one
   * fall back to a Spotify search link and can't be played on that source.
   */
  spotifyUri?: string | null;
};

/** Which service is doing the playing. */
export type Source = "youtube" | "spotify";

/** Track-relative playback position, in seconds. */
export type Progress = {
  current: number;
  duration: number;
};

/**
 * The surface every playback engine exposes, so the player UI never has to
 * know whether YouTube or Spotify is behind it.
 */
export type Engine = {
  ready: boolean;
  playing: boolean;
  buffering: boolean;
  progress: Progress;
  /** False when the engine can't play the current track at all. */
  playable: boolean;
  /**
   * The provider's script never loaded — blocked by an extension, a network
   * policy, or a region restriction. Distinct from "not ready yet".
   */
  blocked: boolean;
  /** Spotify's embed exposes no volume API; the UI dims the slider when false. */
  supportsVolume: boolean;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  seek: (seconds: number) => void;
  setVolume: (volume: number) => void;
};
