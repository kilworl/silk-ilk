import { describe, expect, it } from 'vitest';
import { computeAlerts } from '../../src/domain/alert/alert.js';
import { createAsset, type Asset } from '../../src/domain/asset/asset.js';

const now = new Date('2026-12-31T12:00:00Z');
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);
const thresholds = { prolongedUseDays: 30, maintenanceDays: 7 };

const asset = (overrides: Partial<Asset>): Asset => ({
  ...createAsset(
    overrides.id ?? 'a',
    overrides.code ?? 'HER-000001',
    { type: 'herramienta', name: 'Pulidora' },
    daysAgo(100),
  ),
  ...overrides,
});

describe('computeAlerts', () => {
  it('marca sin_devolver cuando venció la fecha pactada', () => {
    const alerts = computeAlerts(
      [asset({ status: 'en_uso', expectedReturnAt: daysAgo(3), lastMovementAt: daysAgo(10) })],
      now,
      thresholds,
    );
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({ type: 'sin_devolver', days: 3 });
  });

  it('marca uso_prolongado pasado el umbral', () => {
    const alerts = computeAlerts(
      [asset({ status: 'en_uso', lastMovementAt: daysAgo(45) })],
      now,
      thresholds,
    );
    expect(alerts[0]).toMatchObject({ type: 'uso_prolongado', days: 45 });
  });

  it('marca mantenimiento_prolongado y ordena por días', () => {
    const alerts = computeAlerts(
      [
        asset({ id: 'a1', status: 'mantenimiento', lastMovementAt: daysAgo(10) }),
        asset({ id: 'a2', status: 'en_uso', lastMovementAt: daysAgo(40) }),
      ],
      now,
      thresholds,
    );
    expect(alerts.map((a) => a.assetId)).toEqual(['a2', 'a1']);
  });

  it('no alerta activos disponibles o dentro del umbral', () => {
    expect(
      computeAlerts(
        [asset({ status: 'disponible' }), asset({ status: 'en_uso', lastMovementAt: daysAgo(5) })],
        now,
        thresholds,
      ),
    ).toEqual([]);
  });
});
