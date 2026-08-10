import { useState } from "react";
import playlist from "./data/playlist.json";
import { Background } from "./components/Background";
import { OnlineBadge } from "./components/OnlineBadge";
import { Player } from "./components/Player";
import { Wordmark } from "./components/Wordmark";
import type { Track } from "./types";
import "./App.css";

const tracks = playlist as Track[];

export default function App() {
  // Lifted so the highway speeds up while something is playing.
  const [playing, setPlaying] = useState(false);

  return (
    <>
      <Background playing={playing} />

      <main className="stage">
        <OnlineBadge />

        <Wordmark />

        <div className="player-dock">
          <Player tracks={tracks} onPlayingChange={setPlaying} />
        </div>
      </main>
    </>
  );
}
