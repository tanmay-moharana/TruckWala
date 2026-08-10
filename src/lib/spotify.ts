import type { Track } from "../types";

/**
 * Accepts either `spotify:track:<id>` or an open.spotify.com track URL and
 * returns the canonical URI the embed controller wants.
 */
export function toSpotifyUri(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (trimmed.startsWith("spotify:track:")) return trimmed;

  const match = trimmed.match(
    /^https?:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?track\/([A-Za-z0-9]+)/,
  );
  return match ? `spotify:track:${match[1]}` : null;
}

/** Web URL for the "open in Spotify" link, or a search when we have no URI. */
export function spotifyLink(track: Track): string {
  const uri = toSpotifyUri(track.spotifyUri);
  if (uri) return `https://open.spotify.com/track/${uri.split(":")[2]}`;
  const query = encodeURIComponent(`${track.title} ${track.artist}`);
  return `https://open.spotify.com/search/${query}`;
}

export function youTubeLink(track: Track): string {
  const start = Math.floor(track.start ?? 0);
  const base = `https://www.youtube.com/watch?v=${track.youtubeId}`;
  return start > 0 ? `${base}&t=${start}` : base;
}

export const hasSpotify = (track: Track) => toSpotifyUri(track.spotifyUri) !== null;
