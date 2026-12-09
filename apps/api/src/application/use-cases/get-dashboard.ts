import type { AssetStatus } from '../../domain/asset/asset.js';
import {
  DASHBOARD_MONTHS,
  fillMonthly,
  monthKeys,
  startOfDay,
  startOfMonthWindow,
  type MonthlyCount,
} from '../../domain/dashboard/dashboard.js';
import type {
  AssetRepository,
  MovementRepository,
  ProjectRepository,
} from '../ports/repositories.js';
import type { Actor, Clock } from '../ports/services.js';
import { authorize } from './authorize.js';

export interface ProjectLoad {
  projectId: string;
  code: string;
  name: string;
  /** Activos asignados hoy al proyecto. */
  assets: number;
}

export interface DashboardReport {
  generatedAt: Date;
  timeZone: string;
  totalAssets: number;
  statusSummary: Record<AssetStatus, number>;
  movementsToday: number;
  todayByType: { type: string; total: number }[];
  monthly: MonthlyCount[];
  projects: ProjectLoad[];
}

/** Indicadores del tablero general. Lo puede ver cualquier rol con lectura de activos. */
export class GetDashboardUseCase {
  constructor(
    private readonly assets: AssetRepository,
    private readonly movements: MovementRepository,
    private readonly projects: ProjectRepository,
    private readonly clock: Clock,
    private readonly timeZone: string,
  ) {}

  async execute(actor: Actor): Promise<DashboardReport> {
    authorize(actor, 'asset:read');
    const now = this.clock.now();
    const [statusSummary, todayByType, monthlyRaw, byProject, projects] = await Promise.all([
      this.assets.countByStatus(),
      this.movements.countByType(startOfDay(now, this.timeZone)),
      this.movements.countByMonth(
        startOfMonthWindow(now, DASHBOARD_MONTHS, this.timeZone),
        this.timeZone,
      ),
      this.assets.countByProject(),
      this.projects.list({ activeOnly: true }),
    ]);
    const load = new Map(byProject.map((p) => [p.projectId, p.total]));
    return {
      generatedAt: now,
      timeZone: this.timeZone,
      totalAssets: Object.values(statusSummary).reduce((a, b) => a + b, 0),
      statusSummary,
      movementsToday: todayByType.reduce((a, b) => a + b.total, 0),
      todayByType: [...todayByType].sort((a, b) => b.total - a.total),
      monthly: fillMonthly(monthKeys(now, DASHBOARD_MONTHS, this.timeZone), monthlyRaw),
      projects: projects
        .map((p) => ({ projectId: p.id, code: p.code, name: p.name, assets: load.get(p.id) ?? 0 }))
        .sort((a, b) => b.assets - a.assets),
    };
  }
}
