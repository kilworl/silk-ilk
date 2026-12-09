import type { Alert, AlertThresholds } from '@/domain/alert';
import type { AssetStatus } from '@/domain/asset';
import type { AssetGateway, CatalogGateway } from '../ports/gateways';
import { buildLookup } from './lookup';

export interface AlertRow extends Alert {
  projectName: string | null;
  responsibleName: string | null;
}

export interface AlertsDashboard {
  rows: AlertRow[];
  summary: Record<AssetStatus, number>;
  totalAssets: number;
  thresholds: AlertThresholds;
  defaults: AlertThresholds;
}

const FALLBACK_THRESHOLDS: AlertThresholds = {
  prolongedUseDays: 30,
  maintenanceDays: 7,
};

export const getAlertsDashboard = async (deps: {
  assets: AssetGateway;
  catalog: CatalogGateway;
}): Promise<AlertsDashboard> => {
  const [report, projects, users] = await Promise.all([
    deps.assets.alerts(),
    deps.catalog.projects(),
    deps.catalog.users(),
  ]);
  const lookup = buildLookup(projects, users);
  const defaults = report.defaults ?? FALLBACK_THRESHOLDS;
  const thresholds = report.thresholds ?? defaults;
  return {
    summary: report.summary,
    totalAssets: Object.values(report.summary).reduce((a, b) => a + b, 0),
    thresholds,
    defaults,
    rows: report.alerts.map((alert) => ({
      ...alert,
      projectName: lookup.project(alert.projectId)?.name ?? null,
      responsibleName: lookup.user(alert.responsibleId)?.name ?? null,
    })),
  };
};
