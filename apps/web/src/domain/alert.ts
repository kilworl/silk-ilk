import type { AssetStatus, Tone } from './asset';

export type AlertType = 'sin_devolver' | 'uso_prolongado' | 'mantenimiento_prolongado';

export interface Alert {
  type: AlertType;
  assetId: string;
  assetCode: string;
  assetName: string;
  projectId: string | null;
  responsibleId: string | null;
  days: number;
  since: string;
}

export interface AlertThresholds {
  prolongedUseDays: number;
  maintenanceDays: number;
}

export interface AlertsReport {
  alerts: Alert[];
  summary: Record<AssetStatus, number>;
  thresholds?: AlertThresholds;
  defaults?: AlertThresholds;
}

export const ALERT_LABEL: Record<AlertType, string> = {
  sin_devolver: 'Sin devolver',
  uso_prolongado: 'Uso prolongado',
  mantenimiento_prolongado: 'Mantenimiento prolongado',
};

export const ALERT_TONE: Record<AlertType, Tone> = {
  sin_devolver: 'danger',
  uso_prolongado: 'warning',
  mantenimiento_prolongado: 'warning',
};
