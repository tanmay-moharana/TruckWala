# Indian Lo Fi — Baithak

A monsoon listening room: a composed night-city backdrop and a glass player that
streams a curated playlist from **YouTube** or **Spotify**, with the audio coming
from each service's own official embed.

Forked from [akshaytiyer/indian-lo-fi](https://github.com/akshaytiyer/indian-lo-fi)
and reworked in three places: the background, the player, and dual-source playback.

## What changed

### Background

The static photo (`public/bg.png`) is gone. The scene is now composed in markup
and canvas, so it scales to any viewport with no image asset to ship:

- gradient monsoon sky with sodium-lamp glow on the horizon
- a skyline generated deterministically from a seeded PRNG — same city on every
  load — with sparse lit windows
- parallax rain and condensation beads on a canvas, at two depths
- drifting haze, vignette and film grain
- rain **thickens while audio is playing**, the one element that reacts to playback

The whole thing honours `prefers-reduced-motion`: no animation loop, no rain
movement, no lightning.

### Player

- **Dual source** — a YouTube/Spotify toggle; both engines sit behind one
  `Engine` type in [`src/types.ts`](src/types.ts), so the UI never branches on
  which is playing.
- **Volume and mute** — previously absent entirely.
- **A queue** — all tracks, with the playing one marked, plus a `YT only` flag on
  tracks that have no Spotify link yet.
- **A seek bar that works with a keyboard.** The old one was a `div` with
  `role="slider"` and an `onClick` handler, so it could not be operated without a
  mouse. Both sliders are now real `<input type="range">`.
- **Shortcuts** — <kbd>Space</kbd> play/pause, <kbd>←</kbd>/<kbd>→</kbd> track,
  <kbd>↑</kbd>/<kbd>↓</kbd> volume, <kbd>M</kbd> mute, <kbd>S</kbd> shuffle,
  <kbd>R</kbd> repeat.
- **Honest failure states** — if a provider's script is blocked by an extension,
  a network policy, or a region restriction, the player says so and offers a
  direct link, instead of leaving a dead play button with no explanation.

## Sources

| | YouTube | Spotify |
| --- | --- | --- |
| How | IFrame Player API, offscreen | Embed iFrame API |
| Auth | none | none |
| Length | full tracks | **30s previews unless the visitor is signed into Spotify in that browser** |
| Volume API | yes | no — the slider dims and defers to system volume |
| Needs a track link | `youtubeId` (all set) | `spotifyUri` (**not populated — see below**) |

The Spotify iframe stays visible while it is the active source; hiding it is not
allowed under Spotify's embed terms. YouTube is offscreen because only its audio
is used.

### Filling in the Spotify links

`spotifyUri` ships as `null` for every track, so **Spotify playback is inert
until you populate it.** Until then the player shows a notice and falls back to a
Spotify search link, and YouTube keeps working.

To resolve them, create an app at
[developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) —
client credentials only, no user login — and run:

```bash
SPOTIFY_CLIENT_ID=xxx SPOTIFY_CLIENT_SECRET=yyy npm run fetch:spotify
```

```bash
npm run fetch:spotify -- --dry     # preview, write nothing
npm run fetch:spotify -- --force   # re-resolve entries that already have a URI
```

Matches come from a text search and are a best guess. This playlist's `artist`
field is usually `Film — Remixer`, which is not how Spotify indexes these, so
expect misses; check the output and fix any wrong ones by hand. You can also
paste an `open.spotify.com/track/...` URL straight into `spotifyUri` — both that
and the `spotify:track:...` form are accepted.

## Quick start

```bash
npm install
npm run dev
```

Then hit play — browsers block autoplay with sound until a user gesture.

```bash
npm run build && npm run preview
npm run lint
```

## Playlist

The playlist is one long YouTube video sliced into chapters. Each entry in
[`src/data/playlist.json`](src/data/playlist.json):

```json
{
  "id": "VIDEO_ID-00",
  "youtubeId": "VIDEO_ID",
  "title": "Song title",
  "artist": "Film — Remixer",
  "cover": "/covers/album-art.jpg",
  "start": 0,
  "end": 81,
  "spotifyUri": null
}
```

`start`/`end` are seconds within the video; the player treats that window as one
track and advances at the boundary. Optional helper for building the list from a
YouTube playlist (needs a YouTube Data API key):

```bash
YOUTUBE_API_KEY=xxx node scripts/fetch-playlist.mjs PLAYLIST_ID
```

## Layout

```
src/
  components/
    Background.tsx     composed scene: sky, seeded skyline, canvas rain
    Player.tsx         deck UI, source toggle, shortcuts
    Queue.tsx          playlist
    SeekBar.tsx        keyboard-operable range
    OnlineBadge.tsx    live visitor count
  hooks/
    useYouTubeEngine.ts   IFrame API + chapter windows
    useSpotifyEngine.ts   Embed iFrame API controller
  lib/
    spotify.ts         URI parsing, deep links
    format.ts
  types.ts             Track + the shared Engine contract
```

## Deploy

Static build — Vercel, Netlify, Cloudflare Pages, GitHub Pages all work. Output
directory `dist`, build command `npm run build`.

For a real "X online" counter, wire PartyKit or Cloudflare Durable Objects behind
`OnlineBadge`; the bundled Vite plugin only tracks presence on the dev server.

## Notes

- **No audio is downloaded, bundled, or re-hosted.** Playback happens inside
  YouTube's and Spotify's own embedded players; the repo stores only titles,
  artists and IDs.
- Playback depends on embed availability — region locks, login walls and video
  permissions all still apply.
