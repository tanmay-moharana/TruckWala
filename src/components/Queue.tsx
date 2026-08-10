import { formatTime } from "../lib/format";
import { hasSpotify } from "../lib/spotify";
import type { Source, Track } from "../types";

type Props = {
  tracks: Track[];
  index: number;
  playing: boolean;
  source: Source;
  onSelect: (index: number) => void;
};

function chapterLength(track: Track) {
  if (typeof track.end === "number") return track.end - (track.start ?? 0);
  return 0;
}

export function Queue({ tracks, index, playing, source, onSelect }: Props) {
  return (
    <ol className="queue" aria-label="Playlist">
      {tracks.map((track, i) => {
        const active = i === index;
        const unavailable = source === "spotify" && !hasSpotify(track);
        const length = chapterLength(track);

        return (
          <li key={track.id}>
            <button
              type="button"
              className={`queue-row${active ? " is-active" : ""}`}
              aria-current={active ? "true" : undefined}
              onClick={() => onSelect(i)}
            >
              <span className="queue-index" aria-hidden="true">
                {active && playing ? (
                  <span className="queue-eq">
                    <i />
                    <i />
                    <i />
                  </span>
                ) : (
                  String(i + 1).padStart(2, "0")
                )}
              </span>

              <span className="queue-body">
                <span className="queue-title">{track.title}</span>
                <span className="queue-artist">{track.artist}</span>
              </span>

              {unavailable ? (
                <span className="queue-flag" title="No Spotify link yet — plays on YouTube">
                  YT only
                </span>
              ) : null}

              <span className="queue-len">
                {length > 0 ? formatTime(length) : "--:--"}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
