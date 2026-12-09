import { computeAlerts, type Alert, type AlertThresholds } from '../../domain/alert/alert.js';
import type { AssetStatus } from '../../domain/asset/asset.js';
import { ValidationError } from '../../domain/shared/errors.js';
import type { AlertSettingsRepository, AssetRepository } from '../ports/repositories.js';
import type { Actor, Clock } from '../ports/services.js';
import { authorize } from './authorize.js';

export interface AlertsReport {
  alerts: Alert[];
  summary: Record<AssetStatus, number>;
  thresholds: AlertThresholds;
  defaults: AlertThresholds;
}

export class GetAlertsUseCase {
  constructor(
    private readonly assets: AssetRepository,
    private readonly clock: Clock,
    private readonly defaults: AlertThresholds,
    private readonly settings?: AlertSettingsRepository,
  ) {}

  async execute(actor: Actor): Promise<AlertsReport> {
    authorize(actor, 'alert:read');
    const [candidates, summary, saved] = await Promise.all([
      this.assets.listByStatus(['en_uso', 'prestado', 'mantenimiento']),
      this.assets.countByStatus(),
      this.settings ? this.settings.get() : Promise.resolve(null),
    ]);
    const thresholds = saved ?? this.defaults;
    return {
      alerts: computeAlerts(candidates, this.clock.now(), thresholds),
      summary,
      thresholds,
      defaults: this.defaults,
    };
  }
}

export class UpdateAlertThresholdsUseCase {
  constructor(
    private readonly settings: AlertSettingsRepository,
    private readonly defaults: AlertThresholds,
  ) {}

  async execute(actor: Actor, input: Partial<AlertThresholds>): Promise<AlertThresholds> {
    authorize(actor, 'alert:configure');
    const current = (await this.settings.get()) ?? this.defaults;
    const prolongedUseDays = input.prolongedUseDays ?? current.prolongedUseDays;
    const maintenanceDays = input.maintenanceDays ?? current.maintenanceDays;

    if (!Number.isInteger(prolongedUseDays) || prolongedUseDays < 1 || prolongedUseDays > 365) {
      throw new ValidationError('Los días de uso prolongado deben ser un entero entre 1 y 365.');
    }
    if (!Number.isInteger(maintenanceDays) || maintenanceDays < 1 || maintenanceDays > 365) {
      throw new ValidationError('Los días de mantenimiento deben ser un entero entre 1 y 365.');
    }

    const next: AlertThresholds = { prolongedUseDays, maintenanceDays };
    await this.settings.save(next);
    return next;
  }
}
