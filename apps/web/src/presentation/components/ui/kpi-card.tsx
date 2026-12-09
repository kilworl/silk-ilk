'use client';

import type { LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { ui } from '../../theme/tokens';

export function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  accent = 'bg-blue-50 text-blue-600',
  index = 0,
}: {
  label: string;
  value: number | string;
  hint?: string;
  icon: LucideIcon;
  accent?: string;
  index?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 360, damping: 28, delay: index * 0.04 }}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.985 }}
      className={`${ui.card} flex items-center gap-4 p-5 transition-shadow hover:shadow-[0_4px_20px_-6px_rgba(37,99,235,0.16)]`}
    >
      <span
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ring-1 ring-inset ring-black/5 ${accent}`}
      >
        <Icon className="h-6 w-6" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <p className="text-3xl font-semibold tracking-tight text-slate-900">
          {typeof value === 'number' ? value.toLocaleString('es-CO') : value}
        </p>
        {hint && <p className="truncate text-xs text-slate-400">{hint}</p>}
      </div>
    </motion.div>
  );
}
