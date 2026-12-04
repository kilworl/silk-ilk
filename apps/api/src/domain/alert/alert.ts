import type { Asset } from '../asset/asset.js';

export const ALERT_TYPES = ['sin_devolver', 'uso_prolongado', 'mantenimiento_prolongado'] as const;
export type AlertType = (typeof ALERT_TYPES)[number];

export interface Alert {
  type: AlertType;
  assetId: string;
  assetCode: string;
  assetName: string;
  projectId: string | null;
  responsibleId: string | null;
  /** Días transcurridos desde el último movimiento o desde la fecha pactada. */
  days: number;
  since: Date;
}

export interface AlertThresholds {
  prolongedUseDays: number;
  maintenanceDays: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const daysBetween = (from: Date, to: Date) => Math.floor((to.getTime() - from.getTime()) / DAY_MS);

/**
 * Reglas de alertas (puras, sin I/O):
 * - sin_devolver: en uso y la fecha pactada de devolución ya pasó.
 * - uso_prolongado: en uso por más de N días sin movimientos.
 * - mantenimiento_prolongado: en mantenimiento por más de M días.
 */
export const computeAlerts = (assets: Asset[], now: Date, thresholds: AlertThresholds): Alert[] => {
  const alerts: Alert[] = [];
  for (const asset of assets) {
    const base = {
      assetId: asset.id,
      assetCode: asset.code,
      assetName: asset.name,
      projectId: asset.currentProjectId,
      responsibleId: asset.currentResponsibleId,
    };
    const since = asset.lastMovementAt ?? asset.createdAt;

    if (asset.status === 'en_uso' || asset.status === 'prestado') {
      if (asset.expectedReturnAt && asset.expectedReturnAt < now) {
        alerts.push({
          ...base,
          type: 'sin_devolver',
          days: daysBetween(asset.expectedReturnAt, now),
          since: asset.expectedReturnAt,
        });
      } else if (
        asset.status === 'en_uso' &&
        daysBetween(since, now) > thresholds.prolongedUseDays
      ) {
        alerts.push({ ...base, type: 'uso_prolongado', days: daysBetween(since, now), since });
      }
    }

    if (asset.status === 'mantenimiento' && daysBetween(since, now) > thresholds.maintenanceDays) {
      alerts.push({
        ...base,
        type: 'mantenimiento_prolongado',
        days: daysBetween(since, now),
        since,
      });
    }
  }
  return alerts.sort((a, b) => b.days - a.days);
};
