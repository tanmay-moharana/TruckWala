import { useCallback, useEffect, useRef, useState } from "react";
import { toSpotifyUri } from "../lib/spotify";
import type { Engine, Progress, Track } from "../types";

/**
 * Spotify's Embed iFrame API. It gives real play/pause/seek control with no
 * OAuth, at two costs worth knowing:
 *   - anonymous listeners hear 30-second previews (full tracks only when the
 *     visitor is signed into Spotify in this browser), and
 *   - there is no volume API, so the UI dims its volume slider on this source.
 * The iframe stays visible on purpose — hiding Spotify's player is off-limits
 * under their embed terms.
 */

type PlaybackUpdate = {
  data: {
    position: number;
    duration: number;
    isPaused: boolean;
    isBuffering: boolean;
  };
};

type SpotifyController = {
  loadUri: (uri: string) => void;
  play: () => void;
  pause: () => void;
  resume: () => void;
  togglePlay: () => void;
  seek: (seconds: number) => void;
  destroy: () => void;
  addListener: {
    (event: "ready", cb: () => void): void;
    (event: "playback_update", cb: (e: PlaybackUpdate) => void): void;
  };
};

type SpotifyIFrameApi = {
  createController: (
    element: HTMLElement,
    options: { uri?: string; width?: string | number; height?: string | number },
    callback: (controller: SpotifyController) => void,
  ) => void;
};

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: SpotifyIFrameApi) => void;
  }
}

let apiPromise: Promise<SpotifyIFrameApi> | null = null;

function loadSpotifyApi(): Promise<SpotifyIFrameApi> {
  if (apiPromise) return apiPromise;

  apiPromise = new Promise((resolve, reject) => {
    const previous = window.onSpotifyIframeApiReady;
    window.onSpotifyIframeApiReady = (api) => {
      previous?.(api);
      resolve(api);
    };
    const script = document.createElement("script");
    script.src = "https://open.spotify.com/embed/iframe-api/v1";
    script.async = true;
    script.onerror = () => reject(new Error("Spotify embed API failed to load"));
    document.head.appendChild(script);
    window.setTimeout(
      () => reject(new Error("Spotify embed API timed out")),
      10_000,
    );
  });

  return apiPromise;
}

type Options = {
  track: Track;
  active: boolean;
  onEnded: () => void;
};

export function useSpotifyEngine({
  track,
  active,
  onEnded,
}: Options): Engine & { containerRef: React.RefObject<HTMLDivElement | null> } {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<SpotifyController | null>(null);

  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [progress, setProgress] = useState<Progress>({ current: 0, duration: 0 });

  const uri = toSpotifyUri(track.spotifyUri);
  const uriRef = useRef(uri);
  uriRef.current = uri;
  const onEndedRef = useRef(onEnded);
  onEndedRef.current = onEnded;
  const wantPlayRef = useRef(false);
  const endedGuardRef = useRef(false);

  // Build the controller once the source is first selected, so visitors who
  // never touch Spotify never load its script.
  useEffect(() => {
    if (!active || controllerRef.current) return;
    let cancelled = false;

    loadSpotifyApi().catch(() => {
      if (!cancelled) setBlocked(true);
      return null;
    }).then((api) => {
      if (!api || cancelled || !containerRef.current || controllerRef.current) return;

      api.createController(
        containerRef.current,
        { uri: uriRef.current ?? undefined, width: "100%", height: 80 },
        (controller) => {
          if (cancelled) {
            controller.destroy();
            return;
          }
          controllerRef.current = controller;

          controller.addListener("ready", () => setReady(true));
          controller.addListener("playback_update", (event) => {
            const { position, duration, isPaused, isBuffering } = event.data;
            setPlaying(!isPaused);
            setBuffering(Boolean(isBuffering));
            setProgress({ current: position / 1000, duration: duration / 1000 });

            // The embed reports no explicit "ended", so infer it from the
            // playhead reaching the end while paused.
            const finished =
              duration > 0 && position >= duration - 250 && isPaused;
            if (finished && !endedGuardRef.current) {
              endedGuardRef.current = true;
              onEndedRef.current();
              window.setTimeout(() => {
                endedGuardRef.current = false;
              }, 800);
            }
          });
        },
      );
    });

    return () => {
      cancelled = true;
    };
  }, [active]);

  useEffect(() => {
    return () => {
      try {
        controllerRef.current?.destroy();
      } catch {
        /* iframe may already be gone */
      }
      controllerRef.current = null;
    };
  }, []);

  // Follow the selected track.
  useEffect(() => {
    const controller = controllerRef.current;
    if (!controller || !uri) return;
    endedGuardRef.current = false;
    controller.loadUri(uri);
    setProgress({ current: 0, duration: 0 });
    if (active && wantPlayRef.current) {
      // loadUri lands paused; give the embed a beat before resuming.
      window.setTimeout(() => controllerRef.current?.play(), 350);
    }
  }, [uri, active]);

  useEffect(() => {
    if (!active) controllerRef.current?.pause();
  }, [active]);

  const play = useCallback(() => {
    wantPlayRef.current = true;
    controllerRef.current?.play();
  }, []);

  const pause = useCallback(() => {
    wantPlayRef.current = false;
    controllerRef.current?.pause();
  }, []);

  const toggle = useCallback(() => {
    wantPlayRef.current = !playing;
    controllerRef.current?.togglePlay();
  }, [playing]);

  const seek = useCallback((seconds: number) => {
    controllerRef.current?.seek(Math.max(0, seconds));
  }, []);

  // Spotify's embed exposes no volume control.
  const setVolume = useCallback(() => {}, []);

  return {
    containerRef,
    ready,
    playing,
    buffering,
    progress,
    playable: uri !== null,
    blocked,
    supportsVolume: false,
    play,
    pause,
    toggle,
    seek,
    setVolume,
  };
}
