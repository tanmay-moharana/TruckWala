# TruckWala

**Horn OK Please.** A night-highway listening room: the road rushing under you,
reflectors streaking past, oncoming headlights, rain on the windscreen — and a
painted panel of a player streaming a curated playlist from **YouTube** or
**Spotify** through each service's own official embed.

Forked from [akshaytiyer/indian-lo-fi](https://github.com/akshaytiyer/indian-lo-fi)
(originally "Baithak", a monsoon-window room) and rebuilt around Indian truck
art: marigold, sindoor red, peacock and rani pink over night-road black, with
chrome for the trim.

## The scene

Everything that moves is drawn on one canvas so the perspective stays
consistent; sky, roadside glow, vignette and grain sit around it in CSS.

- asphalt receding to a vanishing point, with a centre line and shoulder
  reflectors that accelerate toward you
- oncoming headlights that grow along the same perspective curve
- rain, angled by the wind
- dhaba and truck-stop light spilling in from both shoulders
- **the road speeds up while audio is playing** — the one element that reacts to
  playback

No background image is shipped. Under `prefers-reduced-motion` the scene renders
one static frame and never starts its animation loop.

## The player

- **Dual source** — a YouTube/Spotify toggle. Both engines sit behind one
  `Engine` type in [`src/types.ts`](src/types.ts), so the UI never branches on
  which is playing.
- **The cover is a record label**, and the record turns while it plays. If the
  thumbnail can't be fetched, it falls back to a painted label rather than a
  broken image.
- **Volume and mute**, a **queue**, and shortcuts: <kbd>Space</kbd> play/pause,
  <kbd>←</kbd>/<kbd>→</kbd> track, <kbd>↑</kbd>/<kbd>↓</kbd> volume,
  <kbd>M</kbd> mute, <kbd>S</kbd> shuffle, <kbd>R</kbd> repeat.
- **A seek bar that works with a keyboard.** The original was a `div` with
  `role="slider"` and an `onClick`, so it could not be operated without a mouse.
  Both sliders are real `<input type="range">` now.
- **Honest failure states** — if a provider's script is blocked by an extension,
  a network policy, or a region lock, the player says so and offers a direct
  link instead of leaving a dead play button.

## Sources

| | YouTube | Spotify |
| --- | --- | --- |
| How | IFrame Player API, offscreen | Embed iFrame API |
| Auth | none | none |
| Length | full tracks | **30s previews unless the visitor is signed into Spotify in that browser** |
| Volume API | yes | no — the slider dims and defers to system volume |
| Needs | `youtubeId` (all set) | `spotifyUri` (**not populated — see below**) |

The Spotify iframe stays visible while it is the active source; hiding it is not
allowed under Spotify's embed terms. YouTube is offscreen because only its audio
is used.

### Filling in the Spotify links

`spotifyUri` ships as `null` for every track, so **Spotify playback is inert
until you populate it.** Until then the player shows a notice and falls back to a
Spotify search link, and YouTube keeps working.

Create an app at
[developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) —
client credentials only, no user login — then:

```bash
SPOTIFY_CLIENT_ID=xxx SPOTIFY_CLIENT_SECRET=yyy npm run fetch:spotify
```

```bash
npm run fetch:spotify -- --dry     # preview, write nothing
npm run fetch:spotify -- --force   # re-resolve entries that already have a URI
```

Matches come from a text search and are a best guess. The `artist` field is
usually `Film — Remixer`, which is not how Spotify indexes these, so expect
misses; check the output and fix any wrong ones by hand. Pasting an
`open.spotify.com/track/...` URL into `spotifyUri` works too.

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
  "cover": null,
  "start": 0,
  "end": 81,
  "spotifyUri": null
}
```

`start`/`end` are seconds within the video; the player treats that window as one
track and advances at the boundary. A `null` cover falls back to the video's
YouTube thumbnail. The first chapter starts a few seconds in to clear the
video's cold open.

Optional helper for building the list from a YouTube playlist (needs a YouTube
Data API key):

```bash
YOUTUBE_API_KEY=xxx node scripts/fetch-playlist.mjs PLAYLIST_ID
```

## Layout

```
src/
  components/
    Background.tsx     the highway: road, reflectors, headlights, rain
    Wordmark.tsx       "Horn OK Please" / TruckWala, set in type not an image
    Player.tsx         deck UI, source toggle, shortcuts
    Queue.tsx          playlist
    SeekBar.tsx        keyboard-operable range
    OnlineBadge.tsx    live visitor count
  hooks/
    useYouTubeEngine.ts   IFrame API + chapter windows + cold-open skip
    useSpotifyEngine.ts   Embed iFrame API controller
  lib/
    spotify.ts         URI parsing, deep links
    format.ts
  types.ts             Track + the shared Engine contract
```

## Deploy

Static build — Vercel, Netlify, Cloudflare Pages, GitHub Pages all work. Output
directory `dist`, build command `npm run build`.

For a real "X online" counter, wire PartyKit or Cloudflare Durable Objects
behind `OnlineBadge`; the bundled Vite plugin only tracks presence on the dev
server.

## Notes

- **No audio is downloaded, bundled, or re-hosted.** Playback happens inside
  YouTube's and Spotify's own embedded players; this repo stores only titles,
  artists and IDs.
- Playback depends on embed availability — region locks, login walls and video
  permissions all still apply.
