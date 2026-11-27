import type { Alert } from '@/domain/alert';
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
}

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
  return {
    summary: report.summary,
    totalAssets: Object.values(report.summary).reduce((a, b) => a + b, 0),
    rows: report.alerts.map((alert) => ({
      ...alert,
      projectName: lookup.project(alert.projectId)?.name ?? null,
      responsibleName: lookup.user(alert.responsibleId)?.name ?? null,
    })),
  };
};
