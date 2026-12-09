import type { LucideIcon } from 'lucide-react';
import { ui } from '../../theme/tokens';

export function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  accent = 'bg-blue-50 text-blue-600',
}: {
  label: string;
  value: number | string;
  hint?: string;
  icon: LucideIcon;
  accent?: string;
}) {
  return (
    <div className={`${ui.card} flex items-center gap-4 p-5`}>
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${accent}`}>
        <Icon className="h-6 w-6" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-sm text-slate-500">{label}</p>
        <p className="text-3xl font-semibold tracking-tight text-slate-900">
          {typeof value === 'number' ? value.toLocaleString('es-CO') : value}
        </p>
        {hint && <p className="truncate text-xs text-slate-400">{hint}</p>}
      </div>
    </div>
  );
}
