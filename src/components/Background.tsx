import { useEffect, useRef } from "react";

/**
 * A night highway seen from the cab: road rushing under you, reflectors
 * streaking past, oncoming headlights, rain on the windscreen. Everything
 * moving is drawn on one canvas so the perspective stays consistent; the sky,
 * vignette and grain are CSS underneath and on top.
 *
 * Speed lifts while audio is playing — the only thing on the page that reacts
 * to playback.
 */

type Headlight = { p: number; speed: number; side: -1 | 1 };
type Drop = { x: number; y: number; length: number; speed: number; alpha: number };

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Horizon-to-bottom easing that reads as perspective rather than a ramp. */
const depth = (p: number) => Math.pow(p, 2.2);

export function Background({ playing }: { playing: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playingRef = useRef(playing);
  playingRef.current = playing;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = prefersReducedMotion();

    let width = 0;
    let height = 0;
    let horizon = 0;
    let frame = 0;
    let dashOffset = 0;
    let reflectorOffset = 0;

    const DASHES = 14;
    const REFLECTORS = 18;

    let headlights: Headlight[] = [];
    let drops: Drop[] = [];

    const seed = () => {
      headlights = [
        { p: 0.05, speed: 0.0016, side: -1 },
        { p: 0.42, speed: 0.0021, side: -1 },
        { p: 0.74, speed: 0.0013, side: -1 },
      ];

      const count = reduced ? 0 : Math.round((width * height) / 14000);
      drops = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        length: 10 + Math.random() * 24,
        speed: 6 + Math.random() * 7,
        alpha: 0.08 + Math.random() * 0.16,
      }));
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      horizon = height * 0.44;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };

    const roadY = (p: number) => horizon + (height - horizon) * depth(p);
    // Keeps both shoulders on screen; a wider road throws the edges off at an
    // angle that stops reading as perspective.
    const roadHalf = (p: number) => 24 + (width * 0.6 - 24) * depth(p);
    const centerX = () => width / 2;

    const drawRoad = () => {
      const cx = centerX();

      // Asphalt: a trapezoid from the vanishing point down past both edges.
      ctx.beginPath();
      ctx.moveTo(cx - roadHalf(0), roadY(0));
      ctx.lineTo(cx + roadHalf(0), roadY(0));
      ctx.lineTo(cx + roadHalf(1), roadY(1));
      ctx.lineTo(cx - roadHalf(1), roadY(1));
      ctx.closePath();
      const asphalt = ctx.createLinearGradient(0, horizon, 0, height);
      asphalt.addColorStop(0, "#1d1a2b");
      asphalt.addColorStop(0.45, "#141220");
      asphalt.addColorStop(1, "#0c0a14");
      ctx.fillStyle = asphalt;
      ctx.fill();
    };

    const drawDashes = () => {
      const cx = centerX();
      for (let i = 0; i < DASHES; i += 1) {
        const p = ((i + dashOffset) % DASHES) / DASHES;
        if (p <= 0.008) continue;
        const yTop = roadY(p);
        const yBottom = roadY(Math.min(1, p + 0.035));
        const w = 1.4 + roadHalf(p) * 0.013;
        ctx.fillStyle = `rgba(255, 183, 3, ${0.18 + depth(p) * 0.7})`;
        ctx.fillRect(cx - w / 2, yTop, w, Math.max(1.4, yBottom - yTop));
      }
    };

    const drawReflectors = () => {
      const cx = centerX();
      for (let i = 0; i < REFLECTORS; i += 1) {
        const p = ((i + reflectorOffset) % REFLECTORS) / REFLECTORS;
        if (p <= 0.02) continue;
        const y = roadY(p);
        const half = roadHalf(p);
        const r = 0.9 + depth(p) * 4.2;
        const alpha = 0.2 + depth(p) * 0.75;

        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(cx + side * half, y, r, 0, Math.PI * 2);
          ctx.fillStyle =
            side === -1
              ? `rgba(229, 56, 59, ${alpha})`
              : `rgba(255, 243, 214, ${alpha})`;
          ctx.fill();
        }
      }
    };

    const drawHeadlights = () => {
      const cx = centerX();
      for (const light of headlights) {
        const y = roadY(light.p);
        const half = roadHalf(light.p);
        const spread = 8 + depth(light.p) * 46;
        const r = 1.6 + depth(light.p) * 13;
        const x = cx + light.side * half * 0.5;

        const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 5);
        glow.addColorStop(0, `rgba(255, 245, 214, ${0.5 * (0.25 + depth(light.p))})`);
        glow.addColorStop(1, "rgba(255, 245, 214, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);

        for (const offset of [-spread / 2, spread / 2]) {
          ctx.beginPath();
          ctx.arc(x + offset, y, r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 250, 232, ${0.4 + depth(light.p) * 0.6})`;
          ctx.fill();
        }
      }
    };

    const drawRain = (intensity: number) => {
      ctx.lineCap = "round";
      ctx.lineWidth = 1.1;
      for (const drop of drops) {
        ctx.beginPath();
        ctx.strokeStyle = `rgba(214, 231, 245, ${drop.alpha * intensity})`;
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x - drop.length * 0.18, drop.y + drop.length);
        ctx.stroke();

        drop.y += drop.speed * intensity;
        drop.x -= drop.speed * 0.18 * intensity;
        if (drop.y > height) {
          drop.y = -drop.length;
          drop.x = Math.random() * (width + 120);
        }
        if (drop.x < -60) drop.x = width + Math.random() * 60;
      }
    };

    const render = () => {
      const intensity = playingRef.current ? 1 : 0.55;

      ctx.clearRect(0, 0, width, height);
      drawRoad();
      drawDashes();
      drawReflectors();
      drawHeadlights();
      drawRain(intensity);

      dashOffset += 0.055 * intensity;
      reflectorOffset += 0.045 * intensity;
      for (const light of headlights) {
        light.p += light.speed * intensity * 6;
        // Recycle before they reach the viewer — at p≈1 a pair fills the frame
        // as two bare discs rather than passing traffic.
        if (light.p > 0.82) light.p = 0;
      }

      frame = requestAnimationFrame(render);
    };

    resize();

    if (reduced) {
      ctx.clearRect(0, 0, width, height);
      drawRoad();
      drawDashes();
      drawReflectors();
      drawHeadlights();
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
      <div className="scene-dhaba" />
      <canvas ref={canvasRef} className="scene-road" />
      <div className="scene-vignette" />
      <div className="scene-grain" />
    </div>
  );
}
