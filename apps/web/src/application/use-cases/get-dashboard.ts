import type { Alert, AlertType } from '@/domain/alert';
import { type Access, canViewAlerts } from '@/domain/catalog';
import type { DashboardReport } from '@/domain/dashboard';
import { movementCategory, movementTypeName, type MovementCategory } from '@/domain/movement';
import type { AssetGateway, CatalogGateway, MovementTypeGateway } from '../ports/gateways';
import { buildLookup } from './lookup';

export interface TodayMovement {
  type: string;
  label: string;
  category: MovementCategory;
  total: number;
}

export interface CriticalAlert extends Alert {
  projectName: string | null;
  responsibleName: string | null;
}

export interface DashboardView {
  report: DashboardReport;
  today: TodayMovement[];
  /** null = el rol no tiene permiso de alertas (la sección no se muestra). */
  alerts: { byType: Record<AlertType, number>; top: CriticalAlert[]; total: number } | null;
}

const ALERT_PREVIEW = 6;

/** Compone el tablero: indicadores de la API + alertas solo si el rol las puede ver. */
export const getDashboard = async (
  deps: { assets: AssetGateway; catalog: CatalogGateway; movementTypes: MovementTypeGateway },
  who: Access,
): Promise<DashboardView> => {
  const showAlerts = canViewAlerts(who);
  const [report, types, alertsReport, projects, users] = await Promise.all([
    deps.assets.dashboard(),
    deps.movementTypes.list(),
    showAlerts ? deps.assets.alerts() : Promise.resolve(null),
    showAlerts ? deps.catalog.projects() : Promise.resolve([]),
    showAlerts ? deps.catalog.users() : Promise.resolve([]),
  ]);
  const lookup = buildLookup(projects, users);
  const byType: Record<AlertType, number> = {
    sin_devolver: 0,
    uso_prolongado: 0,
    mantenimiento_prolongado: 0,
  };
  for (const alert of alertsReport?.alerts ?? []) byType[alert.type] += 1;

  return {
    report,
    today: report.todayByType.map((t) => ({
      type: t.type,
      total: t.total,
      label: movementTypeName(types, t.type),
      category: movementCategory(t.type),
    })),
    alerts: alertsReport
      ? {
          byType,
          total: alertsReport.alerts.length,
          top: [...alertsReport.alerts]
            .sort((a, b) => b.days - a.days)
            .slice(0, ALERT_PREVIEW)
            .map((alert) => ({
              ...alert,
              projectName: lookup.project(alert.projectId)?.name ?? null,
              responsibleName: lookup.user(alert.responsibleId)?.name ?? null,
            })),
        }
      : null,
  };
};
