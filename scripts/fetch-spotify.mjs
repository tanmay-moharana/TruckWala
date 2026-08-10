#!/usr/bin/env node
/**
 * Fills in `spotifyUri` for every track in src/data/playlist.json by searching
 * the Spotify catalogue for "<title> <artist>".
 *
 * Needs a Spotify app (https://developer.spotify.com/dashboard) — client
 * credentials only, no user login, because this just reads catalogue metadata:
 *
 *   SPOTIFY_CLIENT_ID=xxx SPOTIFY_CLIENT_SECRET=yyy node scripts/fetch-spotify.mjs
 *
 * Flags:
 *   --dry     print what it would write, change nothing
 *   --force   re-resolve tracks that already have a spotifyUri
 *
 * Matches are a best guess from a text search — skim the output and fix any
 * wrong ones by hand. The `artist` field in this playlist is usually
 * "Film — Remixer", which is not what Spotify indexes, so expect misses.
 */

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const PLAYLIST = join(HERE, "..", "src", "data", "playlist.json");

const dry = process.argv.includes("--dry");
const force = process.argv.includes("--force");

const clientId = process.env.SPOTIFY_CLIENT_ID;
const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

if (!clientId || !clientSecret) {
  console.error(
    "Missing credentials. Set SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET.",
  );
  process.exit(1);
}

async function getToken() {
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
    },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) {
    throw new Error(`token request failed: ${res.status} ${await res.text()}`);
  }
  const data = await res.json();
  return data.access_token;
}

/** Drop the "— Remixer" tail; Spotify indexes the song, not the edit. */
function searchQuery(track) {
  const artist = track.artist.split("—")[0].trim();
  return `${track.title} ${artist}`.trim();
}

async function search(token, track) {
  const url = new URL("https://api.spotify.com/v1/search");
  url.searchParams.set("q", searchQuery(track));
  url.searchParams.set("type", "track");
  url.searchParams.set("limit", "1");

  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });

  if (res.status === 429) {
    const wait = Number(res.headers.get("retry-after") ?? "2");
    console.warn(`  rate limited, waiting ${wait}s`);
    await new Promise((r) => setTimeout(r, wait * 1000));
    return search(token, track);
  }
  if (!res.ok) throw new Error(`search failed: ${res.status}`);

  const data = await res.json();
  const hit = data.tracks?.items?.[0];
  if (!hit) return null;

  return {
    uri: hit.uri,
    label: `${hit.name} — ${hit.artists.map((a) => a.name).join(", ")}`,
  };
}

const tracks = JSON.parse(await readFile(PLAYLIST, "utf8"));
const token = await getToken();

let resolved = 0;
let skipped = 0;
let missed = 0;

for (const track of tracks) {
  if (track.spotifyUri && !force) {
    skipped += 1;
    continue;
  }

  const hit = await search(token, track);
  if (hit) {
    track.spotifyUri = hit.uri;
    resolved += 1;
    console.log(`✓ ${track.title}\n    → ${hit.label}`);
  } else {
    track.spotifyUri = track.spotifyUri ?? null;
    missed += 1;
    console.log(`✗ ${track.title} — no match`);
  }

  // Stay well inside Spotify's rate limit.
  await new Promise((r) => setTimeout(r, 120));
}

console.log(`\nresolved ${resolved}, missed ${missed}, skipped ${skipped}`);

if (dry) {
  console.log("--dry: playlist.json not written");
} else {
  await writeFile(PLAYLIST, `${JSON.stringify(tracks, null, 2)}\n`);
  console.log(`wrote ${PLAYLIST}`);
}
