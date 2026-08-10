import { useState } from "react";
import playlist from "./data/playlist.json";
import { Background } from "./components/Background";
import { OnlineBadge } from "./components/OnlineBadge";
import { Player } from "./components/Player";
import type { Track } from "./types";
import "./App.css";

const tracks = playlist as Track[];

export default function App() {
  // Lifted so the rain can pick up while something is playing.
  const [playing, setPlaying] = useState(false);

  return (
    <>
      <Background playing={playing} />

      <main className="stage">
        <h1 className="sr-only">Baithak</h1>

        <a href="/" className="nav-logo" aria-label="Baithak home">
          <img
            src="/logo.png"
            alt="Baithak — Indian Lofi. Real Moments."
            width={993}
            height={330}
          />
        </a>

        <OnlineBadge />

        <div className="player-dock">
          <Player tracks={tracks} onPlayingChange={setPlaying} />
        </div>
      </main>
    </>
  );
}
