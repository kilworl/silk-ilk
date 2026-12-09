import {
  Archive,
  ArrowLeftRight,
  ArrowUpRight,
  CircleDot,
  ClipboardCheck,
  Handshake,
  RotateCcw,
  SearchX,
  TriangleAlert,
  Undo2,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { AlertType } from '@/domain/alert';
import type { Tone } from '@/domain/asset';
import type { Role } from '@/domain/catalog';
import type { MovementCategory } from '@/domain/movement';

/**
 * Tokens visuales compartidos (mockups SILK v2.0). Un solo lugar define el color e ícono de
 * cada familia de movimiento, de cada tono de estado y de cada rol.
 */
export interface CategoryStyle {
  icon: LucideIcon;
  /** Fondo + texto del chip / ícono. */
  soft: string;
  /** Color sólido (puntos de la línea de tiempo). */
  solid: string;
  /** Hex para gráficos. */
  hex: string;
}

export const CATEGORY_STYLE: Record<MovementCategory, CategoryStyle> = {
  salida: {
    icon: ArrowUpRight,
    soft: 'bg-blue-50 text-blue-700 ring-blue-600/20',
    solid: 'bg-blue-600',
    hex: '#2563eb',
  },
  devolucion: {
    icon: Undo2,
    soft: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    solid: 'bg-emerald-500',
    hex: '#10b981',
  },
  traslado: {
    icon: ArrowLeftRight,
    soft: 'bg-violet-50 text-violet-700 ring-violet-600/20',
    solid: 'bg-violet-500',
    hex: '#8b5cf6',
  },
  mantenimiento: {
    icon: Wrench,
    soft: 'bg-amber-50 text-amber-800 ring-amber-600/20',
    solid: 'bg-amber-500',
    hex: '#f59e0b',
  },
  prestamo: {
    icon: Handshake,
    soft: 'bg-cyan-50 text-cyan-700 ring-cyan-600/20',
    solid: 'bg-cyan-500',
    hex: '#06b6d4',
  },
  baja: {
    icon: Archive,
    soft: 'bg-slate-100 text-slate-700 ring-slate-500/20',
    solid: 'bg-slate-500',
    hex: '#64748b',
  },
  perdida: {
    icon: SearchX,
    soft: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    solid: 'bg-rose-600',
    hex: '#e11d48',
  },
  recuperacion: {
    icon: RotateCcw,
    soft: 'bg-teal-50 text-teal-700 ring-teal-600/20',
    solid: 'bg-teal-500',
    hex: '#14b8a6',
  },
  dano: {
    icon: TriangleAlert,
    soft: 'bg-orange-50 text-orange-700 ring-orange-600/20',
    solid: 'bg-orange-500',
    hex: '#f97316',
  },
  inspeccion: {
    icon: ClipboardCheck,
    soft: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
    solid: 'bg-indigo-500',
    hex: '#6366f1',
  },
  otro: {
    icon: CircleDot,
    soft: 'bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-600/20',
    solid: 'bg-fuchsia-500',
    hex: '#d946ef',
  },
};

export const TONE_STYLE: Record<Tone, string> = {
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  info: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  warning: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  danger: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  neutral: 'bg-slate-100 text-slate-600 ring-slate-500/20',
};

export const ALERT_ACCENT: Record<AlertType, string> = {
  sin_devolver: 'bg-rose-500',
  uso_prolongado: 'bg-orange-500',
  mantenimiento_prolongado: 'bg-amber-400',
};

export const ROLE_STYLE: Record<Role, string> = {
  admin: 'bg-blue-600 text-white',
  bodega: 'bg-emerald-600 text-white',
  campo: 'bg-amber-500 text-white',
  cliente: 'bg-slate-600 text-white',
};

export const ROLE_SOFT: Record<Role, string> = {
  admin: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  bodega: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  campo: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  cliente: 'bg-slate-100 text-slate-700 ring-slate-500/20',
};

/** Clases base reutilizables. */
export const ui = {
  card: 'rounded-2xl border border-slate-100 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06),0_8px_24px_-12px_rgba(15,23,42,0.12)]',
  input:
    'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20',
  primary:
    'inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-500',
  secondary:
    'inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50',
};
