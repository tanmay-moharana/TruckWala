import { useCallback, useEffect, useRef, useState } from "react";
import type { Engine, Progress, Track } from "../types";

declare global {
  interface Window {
    YT?: typeof YT;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<typeof YT> | null = null;

function loadYouTubeApi(): Promise<typeof YT> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;

  apiPromise = new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve(window.YT!);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => reject(new Error("YouTube IFrame API failed to load"));
    document.head.appendChild(script);
    // onerror doesn't fire for every kind of block, so bound the wait too.
    window.setTimeout(
      () => reject(new Error("YouTube IFrame API timed out")),
      10_000,
    );
  });

  return apiPromise;
}

/**
 * Videos tend to open on a few seconds of channel bumper, so the first chapter
 * skips them. Later chapters already start mid-video and are left alone.
 */
const COLD_OPEN_SKIP = 5;

export function effectiveStart(track: Track): number {
  const start = track.start ?? 0;
  return start > 0 ? start : COLD_OPEN_SKIP;
}

/**
 * The playlist is one long video sliced into chapters, so a "track" is a
 * start/end window inside it rather than its own video.
 */
function chapterBounds(track: Track, videoDuration: number) {
  const start = effectiveStart(track);
  const end =
    typeof track.end === "number"
      ? track.end
      : videoDuration > 0
        ? videoDuration
        : start + 1;
  return { start, end: Math.max(end, start + 1) };
}

type Options = {
  track: Track;
  /** False while another source is playing — the engine stays loaded but quiet. */
  active: boolean;
  volume: number;
  muted: boolean;
  onEnded: () => void;
};

export function useYouTubeEngine({
  track,
  active,
  volume,
  muted,
  onEnded,
}: Options): Engine & { containerRef: React.RefObject<HTMLDivElement | null> } {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YT.Player | null>(null);

  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [progress, setProgress] = useState<Progress>({ current: 0, duration: 0 });

  // Refs keep the polling loop and API callbacks off the render path.
  const trackRef = useRef(track);
  trackRef.current = track;
  const onEndedRef = useRef(onEnded);
  onEndedRef.current = onEnded;
  const startedRef = useRef(false);
  const advancingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    loadYouTubeApi().catch(() => {
      if (!cancelled) setBlocked(true);
      return null;
    }).then((YT) => {
      if (!YT || cancelled || !containerRef.current || playerRef.current) return;

      playerRef.current = new YT.Player(containerRef.current, {
        videoId: trackRef.current.youtubeId,
        playerVars: {
          controls: 0,
          disablekb: 1,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          start: Math.floor(effectiveStart(trackRef.current)),
        },
        events: {
          onReady: () => setReady(true),
          onStateChange: (event) => {
            const state = window.YT!.PlayerState;
            setBuffering(event.data === state.BUFFERING);
            if (event.data === state.PLAYING) setPlaying(true);
            else if (
              event.data === state.PAUSED ||
              event.data === state.ENDED
            ) {
              setPlaying(false);
            }
            // A whole-video END only fires on the last chapter.
            if (event.data === state.ENDED) onEndedRef.current();
          },
        },
      });
    });

    return () => {
      cancelled = true;
      try {
        playerRef.current?.destroy?.();
      } catch {
        /* iframe may already be gone */
      }
      playerRef.current = null;
      setReady(false);
      setPlaying(false);
    };
  }, []);

  // Follow the selected track.
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !ready) return;

    const start = Math.max(0, Math.floor(effectiveStart(track)));
    const sameVideo =
      typeof player.getVideoData === "function" &&
      player.getVideoData()?.video_id === track.youtubeId;

    advancingRef.current = false;

    if (sameVideo) {
      player.seekTo(start, true);
      if (!startedRef.current || !active) player.pauseVideo();
    } else if (startedRef.current && active) {
      player.loadVideoById({ videoId: track.youtubeId, startSeconds: start });
    } else {
      player.cueVideoById({ videoId: track.youtubeId, startSeconds: start });
    }
  }, [track, ready, active]);

  // Volume, and silence when another source takes over.
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !ready || typeof player.setVolume !== "function") return;
    player.setVolume(Math.round((muted ? 0 : volume) * 100));
  }, [volume, muted, ready]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player || !ready) return;
    if (!active) player.pauseVideo();
  }, [active, ready]);

  // Track-relative progress, plus chapter-boundary advance.
  useEffect(() => {
    if (!ready || !active) return;

    const id = window.setInterval(() => {
      const player = playerRef.current;
      if (!player || typeof player.getCurrentTime !== "function") return;

      const absolute = player.getCurrentTime() || 0;
      const videoDuration = player.getDuration?.() || 0;
      const { start, end } = chapterBounds(trackRef.current, videoDuration);
      const duration = end - start;

      setProgress({
        current: Math.min(duration, Math.max(0, absolute - start)),
        duration,
      });

      if (!advancingRef.current && playing && absolute >= end - 0.35) {
        advancingRef.current = true;
        onEndedRef.current();
        window.setTimeout(() => {
          advancingRef.current = false;
        }, 600);
      }
    }, 250);

    return () => window.clearInterval(id);
  }, [ready, active, playing]);

  const play = useCallback(() => {
    startedRef.current = true;
    playerRef.current?.playVideo();
  }, []);

  const pause = useCallback(() => {
    playerRef.current?.pauseVideo();
  }, []);

  const toggle = useCallback(() => {
    if (playing) pause();
    else play();
  }, [playing, play, pause]);

  const seek = useCallback((seconds: number) => {
    const player = playerRef.current;
    if (!player) return;
    startedRef.current = true;
    const start = effectiveStart(trackRef.current);
    player.seekTo(Math.max(0, start + seconds), true);
  }, []);

  const setVolume = useCallback((next: number) => {
    playerRef.current?.setVolume?.(Math.round(next * 100));
  }, []);

  return {
    containerRef,
    ready,
    playing,
    buffering,
    progress,
    playable: true,
    blocked,
    supportsVolume: true,
    play,
    pause,
    toggle,
    seek,
    setVolume,
  };
}
