/** Reglas puras del tablero: rangos de fechas en la zona horaria de la operación. */

export const DEFAULT_TIME_ZONE = 'America/Bogota';
export const DASHBOARD_MONTHS = 6;

export interface MonthlyCount {
  /** Mes en formato YYYY-MM (zona horaria de la operación). */
  month: string;
  total: number;
}

const localParts = (date: Date, timeZone: string) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
    second: get('second'),
  };
};

/** Diferencia (ms) entre la hora local de la zona y UTC en ese instante. */
const offsetMs = (date: Date, timeZone: string): number => {
  const p = localParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
};

/** Medianoche local (en la zona dada) del día de `now`, expresada como instante UTC. */
export const startOfDay = (now: Date, timeZone: string = DEFAULT_TIME_ZONE): Date => {
  const p = localParts(now, timeZone);
  return new Date(Date.UTC(p.year, p.month - 1, p.day) - offsetMs(now, timeZone));
};

/** Inicio del primer día del mes que está `months - 1` meses antes del mes de `now`. */
export const startOfMonthWindow = (
  now: Date,
  months: number = DASHBOARD_MONTHS,
  timeZone: string = DEFAULT_TIME_ZONE,
): Date => {
  const p = localParts(now, timeZone);
  return new Date(Date.UTC(p.year, p.month - months, 1) - offsetMs(now, timeZone));
};

/** Claves YYYY-MM de los últimos `months` meses (el actual al final). */
export const monthKeys = (
  now: Date,
  months: number = DASHBOARD_MONTHS,
  timeZone: string = DEFAULT_TIME_ZONE,
): string[] => {
  const p = localParts(now, timeZone);
  return Array.from({ length: months }, (_, i) => {
    const d = new Date(Date.UTC(p.year, p.month - months + i, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  });
};

/** Completa con cero los meses sin movimientos para que la serie sea continua. */
export const fillMonthly = (keys: string[], counts: MonthlyCount[]): MonthlyCount[] => {
  const byMonth = new Map(counts.map((c) => [c.month, c.total]));
  return keys.map((month) => ({ month, total: byMonth.get(month) ?? 0 }));
};

/** Mes YYYY-MM de un instante en la zona dada. */
export const monthOf = (date: Date, timeZone: string = DEFAULT_TIME_ZONE): string => {
  const p = localParts(date, timeZone);
  return `${p.year}-${String(p.month).padStart(2, '0')}`;
};
