import type { ReactNode } from 'react';

/**
 * Multi-bay tubular scaffold drawing (48x48 viewBox):
 * 3 standards, 3 ledger levels, X cross-braces, 2 platforms and base jacks.
 * `scaffoldSvgMarkup` returns the same drawing as a string for Leaflet divIcons.
 */
const SCAFFOLD_PATHS = {
  standards: ['M9 6V40', 'M24 6V40', 'M39 6V40'],
  ledgers: ['M9 14H39', 'M9 24H39', 'M9 34H39'],
  braces: ['M9 14L24 24', 'M24 14L9 24', 'M24 24L39 34', 'M39 24L24 34'],
  platforms: [
    { x: 7, y: 11.5, w: 34, h: 2.5 },
    { x: 7, y: 21.5, w: 34, h: 2.5 },
  ],
  jacks: [9, 24, 39],
} as const;

export function scaffoldSvgMarkup(size = 24, color = 'currentColor', accent = '#f59e0b'): string {
  const p = SCAFFOLD_PATHS;
  const lines = (list: readonly string[], width: number, stroke: string) =>
    list
      .map(
        (d) =>
          `<path d="${d}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" fill="none"/>`,
      )
      .join('');
  const platforms = p.platforms
    .map(
      (r) =>
        `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="0.8" fill="${accent}"/>`,
    )
    .join('');
  const jacks = p.jacks
    .map(
      (x) =>
        `<path d="M${x - 3} 46H${x + 3}M${x} 40V46" stroke="${color}" stroke-width="2" stroke-linecap="round" fill="none"/>`,
    )
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" aria-hidden="true">${lines(p.braces, 1.4, color)}${lines(p.ledgers, 1.8, color)}${platforms}${lines(p.standards, 2.6, color)}${jacks}<circle cx="9" cy="6" r="1.6" fill="${color}"/><circle cx="24" cy="6" r="1.6" fill="${color}"/><circle cx="39" cy="6" r="1.6" fill="${color}"/></svg>`;
}

interface ScaffoldIconProps {
  className?: string;
  size?: number;
  title?: string;
}

export function ScaffoldIcon({ className, size = 20, title }: ScaffoldIconProps) {
  const p = SCAFFOLD_PATHS;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {title ? <title>{title}</title> : null}
      <g stroke="currentColor" strokeLinecap="round" fill="none">
        {p.braces.map((d) => (
          <path key={d} d={d} strokeWidth={1.4} />
        ))}
        {p.ledgers.map((d) => (
          <path key={d} d={d} strokeWidth={1.8} />
        ))}
      </g>
      {p.platforms.map((r) => (
        <rect
          key={r.y}
          x={r.x}
          y={r.y}
          width={r.w}
          height={r.h}
          rx={0.8}
          className="fill-amber-500"
        />
      ))}
      <g stroke="currentColor" strokeLinecap="round" fill="none">
        {p.standards.map((d) => (
          <path key={d} d={d} strokeWidth={2.6} />
        ))}
        {p.jacks.map((x) => (
          <path key={x} d={`M${x - 3} 46H${x + 3}M${x} 40V46`} strokeWidth={2} />
        ))}
      </g>
      {p.jacks.map((x) => (
        <circle key={`c${x}`} cx={x} cy={6} r={1.6} fill="currentColor" />
      ))}
    </svg>
  );
}

interface ScaffoldBadgeProps {
  label?: ReactNode;
  className?: string;
  size?: 'sm' | 'md';
}

export function ScaffoldBadge({
  label = 'Andamio',
  className = '',
  size = 'sm',
}: ScaffoldBadgeProps) {
  const dims = size === 'md' ? 'gap-2 px-3 py-1.5 text-xs' : 'gap-1.5 px-2 py-0.5 text-[11px]';
  return (
    <span
      className={`inline-flex max-w-full items-center whitespace-nowrap rounded-full bg-amber-50 font-semibold text-amber-900 ring-1 ring-amber-500/30 ${dims} ${className}`}
    >
      <ScaffoldIcon size={size === 'md' ? 18 : 14} className="shrink-0 text-amber-800" />
      <span className="truncate">{label}</span>
    </span>
  );
}

/** True when an asset/cargo looks like a scaffold (andamio). */
export function isScaffoldAsset(input: {
  code?: string | null;
  type?: string | null;
  category?: string | null;
  name?: string | null;
}): boolean {
  const code = (input.code ?? '').toUpperCase();
  const hay = `${input.type ?? ''} ${input.category ?? ''} ${input.name ?? ''}`.toLowerCase();
  return code.startsWith('AND-') || code.startsWith('AND ') || hay.includes('andamio');
}
