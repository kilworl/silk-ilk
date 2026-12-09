import Link from 'next/link';
import type { MovementCategory } from '@/domain/movement';
import { CATEGORY_STYLE } from '../theme/tokens';

export function MovementIcon({
  category,
  size = 'md',
}: {
  category: MovementCategory;
  size?: 'sm' | 'md';
}) {
  const { icon: Icon, soft } = CATEGORY_STYLE[category];
  const box = size === 'sm' ? 'h-7 w-7 rounded-lg' : 'h-10 w-10 rounded-xl';
  const glyph = size === 'sm' ? 'h-3.5 w-3.5' : 'h-5 w-5';
  return (
    <span className={`flex shrink-0 items-center justify-center ring-1 ring-inset ${box} ${soft}`}>
      <Icon className={glyph} aria-hidden />
    </span>
  );
}

/** Chip de tipo de movimiento con el color de su familia; si recibe href actúa como filtro. */
export function MovementChip({
  category,
  label,
  href,
  active = false,
}: {
  category: MovementCategory;
  label: string;
  href?: string;
  active?: boolean;
}) {
  const { icon: Icon, soft, solid } = CATEGORY_STYLE[category];
  const className = `inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset transition ${
    active ? `${solid} text-white ring-transparent` : soft
  }`;
  const content = (
    <>
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {label}
    </>
  );
  return href ? (
    <Link href={href} className={`${className} hover:opacity-90`} aria-pressed={active}>
      {content}
    </Link>
  ) : (
    <span className={className}>{content}</span>
  );
}
