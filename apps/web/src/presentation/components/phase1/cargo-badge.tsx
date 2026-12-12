import { CARGO_META, type CargoType } from './live-tracking-types';
import { ScaffoldBadge } from '../ui/scaffold-icon';

export function CargoBadge({
  cargo,
  size = 'sm',
  className = '',
}: {
  cargo: CargoType;
  size?: 'sm' | 'md';
  className?: string;
}) {
  if (cargo === 'andamio') {
    return <ScaffoldBadge label="Andamios" size={size} className={className} />;
  }
  const meta = CARGO_META[cargo];
  const dims = size === 'md' ? 'gap-2 px-3 py-1.5 text-xs' : 'gap-1.5 px-2 py-0.5 text-[11px]';
  return (
    <span
      className={`inline-flex max-w-full items-center whitespace-nowrap rounded-full bg-slate-100 font-semibold text-slate-700 ring-1 ring-slate-300 ${dims} ${className}`}
    >
      <span aria-hidden>{meta.emoji}</span>
      <span className="truncate">{meta.label}</span>
    </span>
  );
}

/** Renders any URL / data-URL image through CSS background (avoids <img> lint warnings). */
export function MediaThumb({
  url,
  label,
  className = '',
}: {
  url: string;
  label: string;
  className?: string;
}) {
  return (
    <div
      role="img"
      aria-label={label}
      className={`bg-slate-100 bg-cover bg-center ${className}`}
      style={{ backgroundImage: `url(${JSON.stringify(url)})` }}
    />
  );
}
