#!/usr/bin/env node
/**
 * Fetch a public YouTube playlist into src/data/playlist.json
 *
 * Usage:
 *   YOUTUBE_API_KEY=xxx node scripts/fetch-playlist.mjs PLAYLIST_ID
 */
import { writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const key = process.env.YOUTUBE_API_KEY;
const playlistId = process.argv[2];

if (!key || !playlistId) {
  console.error(
    "Usage: YOUTUBE_API_KEY=xxx node scripts/fetch-playlist.mjs PLAYLIST_ID",
  );
  process.exit(1);
}

const tracks = [];
let pageToken = "";

do {
  const url = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
  url.searchParams.set("part", "snippet,contentDetails");
  url.searchParams.set("maxResults", "50");
  url.searchParams.set("playlistId", playlistId);
  url.searchParams.set("key", key);
  if (pageToken) url.searchParams.set("pageToken", pageToken);

  const res = await fetch(url);
  if (!res.ok) {
    console.error(await res.text());
    process.exit(1);
  }
  const data = await res.json();

  for (const item of data.items ?? []) {
    const youtubeId = item.contentDetails?.videoId;
    if (!youtubeId) continue;
    const title = item.snippet?.title ?? "Untitled";
    const artist =
      item.snippet?.videoOwnerChannelTitle ??
      item.snippet?.channelTitle ??
      "Unknown";
    tracks.push({
      id: youtubeId,
      youtubeId,
      title,
      artist,
      cover: `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
    });
  }

  pageToken = data.nextPageToken ?? "";
} while (pageToken);

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(root, "src/data/playlist.json");
writeFileSync(out, JSON.stringify(tracks, null, 2) + "\n");
console.log(`Wrote ${tracks.length} tracks → ${out}`);
