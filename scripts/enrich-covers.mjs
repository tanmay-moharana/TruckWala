#!/usr/bin/env node
/**
 * Enrich playlist covers with square iTunes album artwork.
 *
 * Usage:
 *   node scripts/enrich-covers.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const playlistPath = resolve(root, "src/data/playlist.json");
const tracks = JSON.parse(readFileSync(playlistPath, "utf8"));

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function toSquareArtwork(url) {
  // iTunes artworkUrl100 → request a larger square asset
  return url
    .replace(/100x100bb\.jpg/i, "600x600bb.jpg")
    .replace(/100x100bb\.png/i, "600x600bb.png");
}

function cleanQuery(title, artist) {
  const bad = [
    /\(.*?\)/g,
    /\[.*?\]/g,
    /\bhd\b/gi,
    /\bfull\b/gi,
    /\bsong\b/gi,
    /\blyrics?\b/gi,
    /\bvideo\b/gi,
    /\bofficial\b/gi,
    /\benglish translation\b/gi,
    /\bw\/\b/gi,
    /\|.+$/g,
  ];
  let t = title;
  for (const re of bad) t = t.replace(re, " ");
  t = t.replace(/\s+/g, " ").trim();
  const a = (artist || "")
    .replace(/official/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  return [t, a].filter(Boolean).join(" ");
}

async function searchItunes(term) {
  const url = new URL("https://itunes.apple.com/search");
  url.searchParams.set("term", term);
  url.searchParams.set("media", "music");
  url.searchParams.set("entity", "song");
  url.searchParams.set("limit", "5");
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  const hit = data.results?.find((r) => r.artworkUrl100) ?? null;
  return hit;
}

let updated = 0;
let failed = 0;

for (const track of tracks) {
  const query = cleanQuery(track.title, track.artist);
  if (!query) {
    failed += 1;
    continue;
  }

  try {
    const hit = await searchItunes(query);
    if (hit?.artworkUrl100) {
      track.cover = toSquareArtwork(hit.artworkUrl100);
      if (hit.trackName && (!track.title || track.title.length > 80)) {
        // keep existing titles; only upgrade cover
      }
      if (hit.artistName && (!track.artist || track.artist === "Unknown")) {
        track.artist = hit.artistName;
      }
      updated += 1;
      console.log(`✓ ${track.title} → album art`);
    } else {
      // Fall back to a tighter YouTube still (still cropped square in UI)
      track.cover = `https://i.ytimg.com/vi/${track.youtubeId}/hqdefault.jpg`;
      failed += 1;
      console.log(`· ${track.title} (no iTunes match)`);
    }
  } catch (err) {
    failed += 1;
    console.error(`✗ ${track.title}`, err.message);
  }

  await sleep(80);
}

writeFileSync(playlistPath, JSON.stringify(tracks, null, 2) + "\n");
console.log(`\nDone. Updated ${updated}, fallback ${failed}. Wrote ${playlistPath}`);
