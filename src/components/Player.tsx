import { useCallback, useEffect, useRef, useState } from "react";
import { Queue } from "./Queue";
import { SeekBar } from "./SeekBar";
import { useSpotifyEngine } from "../hooks/useSpotifyEngine";
import { useYouTubeEngine } from "../hooks/useYouTubeEngine";
import { formatTime } from "../lib/format";
import { hasSpotify, spotifyLink, youTubeLink } from "../lib/spotify";
import type { Engine, Source, Track } from "../types";

function shuffleOrder(length: number, current: number) {
  const rest = Array.from({ length }, (_, i) => i).filter((i) => i !== current);
  for (let i = rest.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [current, ...rest];
}

type Props = {
  tracks: Track[];
  onPlayingChange?: (playing: boolean) => void;
};

export function Player({ tracks, onPlayingChange }: Props) {
  const [index, setIndex] = useState(0);
  const [order, setOrder] = useState(() => tracks.map((_, i) => i));
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [source, setSource] = useState<Source>("youtube");
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);

  const track = tracks[index] ?? tracks[0];
  const cover = track.cover || `https://i.ytimg.com/vi/${track.youtubeId}/hqdefault.jpg`;

  const indexRef = useRef(index);
  indexRef.current = index;
  const orderRef = useRef(order);
  orderRef.current = order;
  const repeatRef = useRef(repeat);
  repeatRef.current = repeat;
  const activeEngineRef = useRef<Engine | null>(null);

  const advance = useCallback((delta: number) => {
    const currentOrder = orderRef.current;
    const position = currentOrder.indexOf(indexRef.current);
    const next =
      currentOrder[(position + delta + currentOrder.length) % currentOrder.length];
    indexRef.current = next;
    setIndex(next);
  }, []);

  const handleEnded = useCallback(() => {
    if (repeatRef.current) {
      const engine = activeEngineRef.current;
      engine?.seek(0);
      engine?.play();
      return;
    }
    advance(1);
  }, [advance]);

  const youtube = useYouTubeEngine({
    track,
    active: source === "youtube",
    volume,
    muted,
    onEnded: handleEnded,
  });

  const spotify = useSpotifyEngine({
    track,
    active: source === "spotify",
    onEnded: handleEnded,
  });

  const engine: Engine = source === "youtube" ? youtube : spotify;

  useEffect(() => {
    activeEngineRef.current = engine;
  });

  useEffect(() => {
    onPlayingChange?.(engine.playing);
  }, [engine.playing, onPlayingChange]);

  const toggleShuffle = useCallback(() => {
    setShuffle((on) => {
      const next = !on;
      const nextOrder = next
        ? shuffleOrder(tracks.length, indexRef.current)
        : tracks.map((_, i) => i);
      orderRef.current = nextOrder;
      setOrder(nextOrder);
      return next;
    });
  }, [tracks]);

  const adjustVolume = useCallback((delta: number) => {
    setMuted(false);
    setVolume((current) => Math.min(1, Math.max(0, current + delta)));
  }, []);

  // Shortcuts, skipped while a control or text field has focus.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT", "BUTTON", "A"].includes(target.tagName))
      ) {
        return;
      }

      switch (event.code) {
        case "Space":
          event.preventDefault();
          engine.toggle();
          break;
        case "ArrowRight":
          advance(1);
          break;
        case "ArrowLeft":
          advance(-1);
          break;
        case "ArrowUp":
          event.preventDefault();
          adjustVolume(0.05);
          break;
        case "ArrowDown":
          event.preventDefault();
          adjustVolume(-0.05);
          break;
        case "KeyM":
          setMuted((m) => !m);
          break;
        case "KeyS":
          toggleShuffle();
          break;
        case "KeyR":
          setRepeat((r) => !r);
          break;
        default:
          break;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [engine, advance, adjustVolume, toggleShuffle]);

  const { current, duration } = engine.progress;
  const spotifyMissing = source === "spotify" && !hasSpotify(track);
  const transportDisabled = !engine.ready || spotifyMissing || engine.blocked;
  const sourceName = source === "youtube" ? "YouTube" : "Spotify";

  return (
    <div className="player-wrap">
      {/* YouTube plays audio-only from an offscreen iframe. */}
      <div className="yt-hidden" aria-hidden="true">
        <div ref={youtube.containerRef} />
      </div>

      <section className="deck" aria-label="Player">
        <div className="deck-art">
          <div className={`vinyl${engine.playing ? " is-spinning" : ""}`} aria-hidden="true" />
          <img src={cover} alt={`${track.title} cover art`} />
        </div>

        <div className="deck-side">
          <div className="deck-top">
            <span className="pill" aria-live="polite">
              <span className={`pill-dot${engine.playing ? " is-live" : ""}`} />
              {engine.buffering ? "buffering" : engine.playing ? "now playing" : "paused"}
            </span>

            <div className="source-toggle" role="group" aria-label="Playback source">
              <button
                type="button"
                className={`source-btn${source === "youtube" ? " is-active" : ""}`}
                aria-pressed={source === "youtube"}
                onClick={() => setSource("youtube")}
              >
                YouTube
              </button>
              <button
                type="button"
                className={`source-btn${source === "spotify" ? " is-active" : ""}`}
                aria-pressed={source === "spotify"}
                onClick={() => setSource("spotify")}
              >
                Spotify
              </button>
            </div>
          </div>

          <div className="deck-meta">
            <p className="deck-title" title={track.title}>
              {track.title}
            </p>
            <p className="deck-artist" title={track.artist}>
              {track.artist}
            </p>
          </div>

          {engine.blocked ? (
            <p className="notice">
              {sourceName} didn’t load — an extension, your network, or a region
              restriction may be blocking it.{" "}
              <a
                href={source === "youtube" ? youTubeLink(track) : spotifyLink(track)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open this track on {sourceName}
              </a>
              .
            </p>
          ) : spotifyMissing ? (
            <p className="notice">
              No Spotify link saved for this track yet.{" "}
              <a href={spotifyLink(track)} target="_blank" rel="noopener noreferrer">
                Search it on Spotify
              </a>{" "}
              or switch back to YouTube.
            </p>
          ) : null}

          <div className="deck-progress">
            <SeekBar
              label="Seek"
              value={current}
              max={duration}
              disabled={transportDisabled || duration <= 0}
              valueText={`${formatTime(current)} of ${formatTime(duration)}`}
              onChange={(value) => engine.seek(value)}
            />
            <div className="deck-time">
              <span>{formatTime(current)}</span>
              <span className="deck-time-end">{formatTime(duration)}</span>
            </div>
          </div>

          <div className="deck-controls">
            <button
              type="button"
              className={`ctrl soft${shuffle ? " is-active" : ""}`}
              aria-label="Shuffle"
              aria-pressed={shuffle}
              onClick={toggleShuffle}
            >
              <img src="/player/shuffle.svg" alt="" width={18} height={18} />
            </button>

            <button
              type="button"
              className="ctrl"
              aria-label="Previous track"
              onClick={() => advance(-1)}
            >
              <img src="/player/skip-back.svg" alt="" width={20} height={20} />
            </button>

            <button
              type="button"
              className="play"
              aria-label={engine.playing ? "Pause" : "Play"}
              onClick={engine.toggle}
              disabled={transportDisabled}
            >
              <img
                src={engine.playing ? "/player/pause.svg" : "/player/play.svg"}
                alt=""
                width={18}
                height={18}
              />
            </button>

            <button
              type="button"
              className="ctrl"
              aria-label="Next track"
              onClick={() => advance(1)}
            >
              <img src="/player/skip-forward.svg" alt="" width={20} height={20} />
            </button>

            <button
              type="button"
              className={`ctrl soft${repeat ? " is-active" : ""}`}
              aria-label="Repeat"
              aria-pressed={repeat}
              onClick={() => setRepeat((value) => !value)}
            >
              <img src="/player/repeat.svg" alt="" width={18} height={18} />
            </button>
          </div>

          <div className="deck-bottom">
            <div
              className={`volume${engine.supportsVolume ? "" : " is-off"}`}
              title={
                engine.supportsVolume
                  ? undefined
                  : "Spotify's embedded player has no volume API — use your system volume."
              }
            >
              <button
                type="button"
                className="ctrl tiny"
                aria-label={muted ? "Unmute" : "Mute"}
                aria-pressed={muted}
                disabled={!engine.supportsVolume}
                onClick={() => setMuted((value) => !value)}
              >
                {muted || volume === 0 ? "🔇" : "🔊"}
              </button>
              <SeekBar
                className="range-sm"
                label="Volume"
                value={muted ? 0 : volume}
                max={1}
                step={0.01}
                disabled={!engine.supportsVolume}
                valueText={`${Math.round((muted ? 0 : volume) * 100)} percent`}
                onChange={(value) => {
                  setMuted(false);
                  setVolume(value);
                }}
              />
            </div>

            <div className="links">
              <a href={youTubeLink(track)} target="_blank" rel="noopener noreferrer">
                YouTube ↗
              </a>
              <a href={spotifyLink(track)} target="_blank" rel="noopener noreferrer">
                Spotify ↗
              </a>
              <button
                type="button"
                className="queue-toggle"
                aria-expanded={queueOpen}
                onClick={() => setQueueOpen((open) => !open)}
              >
                Queue ({tracks.length}) {queueOpen ? "▾" : "▸"}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Spotify's embed must stay visible while it's the active source. */}
      <div className={`spotify-embed${source === "spotify" ? "" : " is-hidden"}`}>
        <div ref={spotify.containerRef} />
      </div>

      {queueOpen ? (
        <Queue
          tracks={tracks}
          index={index}
          playing={engine.playing}
          source={source}
          onSelect={(next) => {
            indexRef.current = next;
            setIndex(next);
          }}
        />
      ) : null}
    </div>
  );
}
