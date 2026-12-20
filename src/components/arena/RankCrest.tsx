import type { CSSProperties } from 'react';

/** Small tier-coloured crest used as rank identity (not emoji art). */
export function RankCrest({ color, size = 15, className = '' }: { color: string; size?: number; className?: string }) {
  const style = { '--crest-color': color } as CSSProperties;
  return (
    <svg aria-hidden="true" viewBox="0 0 32 36" width={size} height={size * 1.125} className={`shrink-0 ${className}`} style={style} fill="none">
      <path d="M16 1.8 29.2 7v9.7c0 8.2-5.4 14.2-13.2 18C8.2 30.9 2.8 24.9 2.8 16.7V7L16 1.8Z" fill="color-mix(in srgb, var(--crest-color) 20%, #0c1228)" stroke="var(--crest-color)" strokeWidth="1.8" />
      <path d="m16 7 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L16 7Z" fill="var(--crest-color)" stroke="var(--crest-color)" strokeLinejoin="round" strokeWidth=".7" />
    </svg>
  );
}
