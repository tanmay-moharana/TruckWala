import type { CSSProperties } from "react";

type Props = {
  value: number;
  max: number;
  step?: number;
  disabled?: boolean;
  label: string;
  valueText?: string;
  className?: string;
  onChange: (value: number) => void;
};

/**
 * A real <input type="range">, so dragging, arrow keys, Home/End and screen
 * reader semantics all come for free — the previous seek bar was a div with an
 * onClick and no keyboard path at all.
 */
export function SeekBar({
  value,
  max,
  step = 0.1,
  disabled = false,
  label,
  valueText,
  className = "",
  onChange,
}: Props) {
  const safeMax = max > 0 ? max : 1;
  const fraction = Math.min(1, Math.max(0, value / safeMax));

  return (
    <input
      type="range"
      className={`range ${className}`}
      style={{ "--fill": `${fraction * 100}%` } as CSSProperties}
      min={0}
      max={safeMax}
      step={step}
      value={Math.min(value, safeMax)}
      disabled={disabled}
      aria-label={label}
      aria-valuetext={valueText}
      onChange={(event) => onChange(Number(event.target.value))}
    />
  );
}
