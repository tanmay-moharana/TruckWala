import { useEffect, useRef } from "react";

type Drop = {
  x: number;
  y: number;
  length: number;
  speed: number;
  alpha: number;
  width: number;
};

type Bead = { x: number; y: number; r: number; alpha: number };

/** Deterministic pseudo-random, so the skyline is identical on every load. */
function lcg(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

type Building = {
  x: number;
  y: number;
  w: number;
  h: number;
  windows: { x: number; y: number }[];
};

const SKYLINE_W = 1440;
const SKYLINE_H = 420;

function buildSkyline(): Building[] {
  const random = lcg(20260810);
  const buildings: Building[] = [];
  let x = -20;

  while (x < SKYLINE_W) {
    const w = 42 + Math.round(random() * 74);
    const h = 90 + Math.round(random() * 240);
    const y = SKYLINE_H - h;
    const windows: { x: number; y: number }[] = [];

    // A sparse grid of lit windows — most flats are dark at this hour.
    for (let wy = y + 14; wy < SKYLINE_H - 16; wy += 20) {
      for (let wx = x + 9; wx < x + w - 12; wx += 15) {
        if (random() < 0.34) windows.push({ x: wx, y: wy });
      }
    }

    buildings.push({ x, y, w, h, windows });
    x += w + 5 + Math.round(random() * 12);
  }

  return buildings;
}

const SKYLINE = buildSkyline();

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * A monsoon window, composed rather than photographed: gradient sky and city
 * glow in CSS, rain and condensation on a canvas. Rain thickens while audio is
 * playing, which is the only thing on the page that reacts to playback.
 */
export function Background({ playing }: { playing: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playingRef = useRef(playing);
  playingRef.current = playing;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let drops: Drop[] = [];
    let beads: Bead[] = [];
    let frame = 0;
    let flash = 0;
    let nextFlash = 400 + Math.random() * 900;
    let ticks = 0;

    const reduced = prefersReducedMotion();

    const seed = () => {
      // Two depths of rain: far drops are thin and slow, near drops fast.
      const count = reduced ? 0 : Math.round((width * height) / 9000);
      drops = Array.from({ length: count }, () => {
        const far = Math.random() < 0.55;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          length: far ? 8 + Math.random() * 12 : 16 + Math.random() * 26,
          speed: far ? 3.2 + Math.random() * 2.4 : 7 + Math.random() * 5,
          alpha: far ? 0.08 + Math.random() * 0.1 : 0.16 + Math.random() * 0.18,
          width: far ? 0.7 : 1.15,
        };
      });

      const beadCount = Math.round((width * height) / 26000);
      beads = Array.from({ length: beadCount }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.6 + Math.random() * 2.4,
        alpha: 0.05 + Math.random() * 0.14,
      }));
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };

    const drawBeads = () => {
      for (const bead of beads) {
        ctx.beginPath();
        ctx.arc(bead.x, bead.y, bead.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(226, 232, 240, ${bead.alpha})`;
        ctx.fill();
      }
    };

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      drawBeads();

      // A rare, soft sheet-lightning glow — slow and low-contrast on purpose.
      if (!reduced) {
        ticks += 1;
        if (ticks > nextFlash) {
          flash = 1;
          ticks = 0;
          nextFlash = 500 + Math.random() * 1200;
        }
        if (flash > 0) {
          ctx.fillStyle = `rgba(173, 196, 230, ${flash * 0.055})`;
          ctx.fillRect(0, 0, width, height);
          flash = Math.max(0, flash - 0.014);
        }
      }

      const intensity = playingRef.current ? 1 : 0.55;
      ctx.lineCap = "round";
      for (const drop of drops) {
        ctx.beginPath();
        ctx.strokeStyle = `rgba(203, 225, 245, ${drop.alpha * intensity})`;
        ctx.lineWidth = drop.width;
        ctx.moveTo(drop.x, drop.y);
        // Slight slant so it reads as wind-driven rain.
        ctx.lineTo(drop.x - drop.length * 0.22, drop.y + drop.length);
        ctx.stroke();

        drop.y += drop.speed * intensity;
        drop.x -= drop.speed * 0.22 * intensity;

        if (drop.y > height) {
          drop.y = -drop.length;
          drop.x = Math.random() * (width + 120);
        }
        if (drop.x < -60) drop.x = width + Math.random() * 60;
      }

      frame = requestAnimationFrame(render);
    };

    resize();

    if (reduced) {
      ctx.clearRect(0, 0, width, height);
      drawBeads();
    } else {
      frame = requestAnimationFrame(render);
    }

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return (
    <div className="scene" aria-hidden="true">
      <div className="scene-sky" />

      <svg
        className="scene-skyline"
        viewBox={`0 0 ${SKYLINE_W} ${SKYLINE_H}`}
        preserveAspectRatio="none"
        focusable="false"
      >
        {SKYLINE.map((building, i) => (
          <g key={i}>
            <rect
              x={building.x}
              y={building.y}
              width={building.w}
              height={building.h}
              fill="#0a0711"
            />
            {building.windows.map((window, j) => (
              <rect
                key={j}
                x={window.x}
                y={window.y}
                width={5}
                height={7}
                fill="#e8a35a"
                opacity={0.35 + ((i + j) % 4) * 0.12}
              />
            ))}
          </g>
        ))}
      </svg>

      <div className="scene-glow" />
      <div className="scene-haze" />
      <canvas ref={canvasRef} className="scene-rain" />
      <div className="scene-vignette" />
      <div className="scene-grain" />
    </div>
  );
}
