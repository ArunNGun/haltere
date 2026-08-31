/**
 * HaltereLogo — the app's barbell icon.
 *
 * Two usage modes:
 *   <HaltereLogo size={40} />          — inline SVG (colour follows CSS vars)
 *   <HaltereLogo size={40} image />    — <img> pointing at /icon.svg (for og/meta contexts)
 *
 * The inline variant is the default; use it everywhere inside the app so the
 * accent colour responds to theme changes without a re-fetch.
 */

import Image from 'next/image';

interface HaltereLogoProps {
  /** Width and height in px. Default 40. */
  size?: number;
  /** Render as <img src="/icon.svg"> instead of inline SVG. */
  image?: boolean;
  className?: string;
}

export function HaltereLogo({ size = 40, image = false, className }: HaltereLogoProps) {
  const style: React.CSSProperties = { width: size, height: size, flexShrink: 0 };

  if (image) {
    return (
      <Image
        src="/icon.svg"
        alt="Haltere"
        width={size}
        height={size}
        className={className}
        style={{ ...style, borderRadius: Math.round(size * 0.25) }}
        priority
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-label="Haltere"
      className={className}
      style={style}
    >
      {/* Rounded square background */}
      <rect width="40" height="40" rx="10" fill="var(--accent)" />
      {/* Barbell bar */}
      <rect x="4" y="18.5" width="32" height="3" rx="1.5" fill="white" opacity="0.3" />
      {/* Left plate */}
      <rect x="4" y="13" width="6" height="14" rx="2" fill="white" />
      {/* Right plate */}
      <rect x="30" y="13" width="6" height="14" rx="2" fill="white" />
      {/* Left collar */}
      <rect x="10" y="16" width="4" height="8" rx="1" fill="white" opacity="0.7" />
      {/* Right collar */}
      <rect x="26" y="16" width="4" height="8" rx="1" fill="white" opacity="0.7" />
    </svg>
  );
}
