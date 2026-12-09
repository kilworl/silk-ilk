import type { AssetStatus } from './asset';

export interface MonthlyCount {
  /** YYYY-MM en hora de Colombia. */
  month: string;
  total: number;
}

export interface ProjectLoad {
  projectId: string;
  code: string;
  name: string;
  assets: number;
}

/** Indicadores del tablero tal como los entrega la API (`GET /dashboard`). */
export interface DashboardReport {
  generatedAt: string;
  timeZone: string;
  totalAssets: number;
  statusSummary: Record<AssetStatus, number>;
  movementsToday: number;
  todayByType: { type: string; total: number }[];
  monthly: MonthlyCount[];
  projects: ProjectLoad[];
}

const MONTH_SHORT = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

/** "2026-12" → "Dic 26". */
export const monthLabel = (month: string): string => {
  const [year, m] = month.split('-');
  const index = Number(m) - 1;
  return `${MONTH_SHORT[index] ?? m} ${(year ?? '').slice(2)}`;
};

/** Porcentaje (0–100) de una parte sobre el máximo, protegido contra división por cero. */
export const shareOf = (part: number, max: number): number =>
  max <= 0 ? 0 : Math.round(Math.min(Math.max(part / max, 0), 1) * 100);

/** Activos en uso u operando fuera de bodega (en uso + prestados). */
export const assetsInField = (summary: Record<AssetStatus, number>): number =>
  (summary.en_uso ?? 0) + (summary.prestado ?? 0);
