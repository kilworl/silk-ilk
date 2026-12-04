import { computeAlerts, type Alert, type AlertThresholds } from '../../domain/alert/alert.js';
import type { AssetStatus } from '../../domain/asset/asset.js';
import type { AssetRepository } from '../ports/repositories.js';
import type { Actor, Clock } from '../ports/services.js';
import { authorize } from './authorize.js';

export interface AlertsReport {
  alerts: Alert[];
  summary: Record<AssetStatus, number>;
}

export class GetAlertsUseCase {
  constructor(
    private readonly assets: AssetRepository,
    private readonly clock: Clock,
    private readonly thresholds: AlertThresholds,
  ) {}

  async execute(actor: Actor): Promise<AlertsReport> {
    authorize(actor, 'alert:read');
    const [candidates, summary] = await Promise.all([
      this.assets.listByStatus(['en_uso', 'prestado', 'mantenimiento']),
      this.assets.countByStatus(),
    ]);
    return { alerts: computeAlerts(candidates, this.clock.now(), this.thresholds), summary };
  }
}
