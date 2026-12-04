import { describe, expect, it } from 'vitest';
import { createAsset, type Asset } from '../../src/domain/asset/asset.js';
import {
  allowedMovements,
  planMovement,
  type MovementRequest,
} from '../../src/domain/movement/movement.js';
import {
  ConflictError,
  InvalidTransitionError,
  ValidationError,
} from '../../src/domain/shared/errors.js';

const now = new Date('2026-12-01T12:00:00Z');
const ids = { movementId: 'mov-1', performedById: 'user-bodega' };
const baseAsset = (): Asset =>
  createAsset('asset-1', 'AND-000001', { type: 'andamio', name: 'Cuerpo andamio 1.5m' }, now);

const request = (overrides: Partial<MovementRequest>): MovementRequest => ({
  clientId: 'client-1',
  type: 'salida',
  occurredAt: now,
  ...overrides,
});

describe('planMovement', () => {
  it('salida: asigna proyecto y responsable y pasa a en_uso', () => {
    const { asset, movement } = planMovement(
      baseAsset(),
      request({ projectId: 'p1', responsibleId: 'u1', location: 'Torre 2' }),
      ids,
      now,
    );
    expect(asset).toMatchObject({
      status: 'en_uso',
      currentProjectId: 'p1',
      currentResponsibleId: 'u1',
      location: 'Torre 2',
      version: 1,
      lastMovementAt: now,
    });
    expect(movement).toMatchObject({
      fromStatus: 'disponible',
      toStatus: 'en_uso',
      toProjectId: 'p1',
    });
  });

  it('salida exige proyecto y responsable', () => {
    expect(() => planMovement(baseAsset(), request({ responsibleId: 'u1' }), ids, now)).toThrow(
      ValidationError,
    );
    expect(() => planMovement(baseAsset(), request({ projectId: 'p1' }), ids, now)).toThrow(
      ValidationError,
    );
  });

  it('devolución libera el activo y lo deja en bodega', () => {
    const out = planMovement(
      baseAsset(),
      request({ projectId: 'p1', responsibleId: 'u1' }),
      ids,
      now,
    ).asset;
    const later = new Date(now.getTime() + 3_600_000);
    const { asset, movement } = planMovement(
      out,
      request({ clientId: 'c2', type: 'devolucion', occurredAt: later }),
      ids,
      later,
    );
    expect(asset).toMatchObject({
      status: 'disponible',
      currentProjectId: null,
      location: 'Bodega',
      version: 2,
    });
    expect(movement.fromProjectId).toBe('p1');
  });

  it('traslado debe cambiar proyecto o responsable', () => {
    const out = planMovement(
      baseAsset(),
      request({ projectId: 'p1', responsibleId: 'u1' }),
      ids,
      now,
    ).asset;
    expect(() =>
      planMovement(
        out,
        request({ type: 'traslado', projectId: 'p1', responsibleId: 'u1' }),
        ids,
        now,
      ),
    ).toThrow(ValidationError);
    expect(
      planMovement(
        out,
        request({ type: 'traslado', projectId: 'p2', responsibleId: 'u1' }),
        ids,
        now,
      ).asset.currentProjectId,
    ).toBe('p2');
  });

  it('rechaza transiciones inválidas (devolver algo que está en bodega)', () => {
    expect(() => planMovement(baseAsset(), request({ type: 'devolucion' }), ids, now)).toThrow(
      InvalidTransitionError,
    );
  });

  it('detecta conflictos offline: movimiento anterior al último aplicado', () => {
    const out = planMovement(
      baseAsset(),
      request({ projectId: 'p1', responsibleId: 'u1' }),
      ids,
      now,
    ).asset;
    const before = new Date(now.getTime() - 60_000);
    expect(() =>
      planMovement(out, request({ type: 'devolucion', occurredAt: before }), ids, now),
    ).toThrow(ConflictError);
  });

  it('rechaza fechas en el futuro', () => {
    const future = new Date(now.getTime() + 60 * 60_000);
    expect(() =>
      planMovement(
        baseAsset(),
        request({ projectId: 'p1', responsibleId: 'u1', occurredAt: future }),
        ids,
        now,
      ),
    ).toThrow(ValidationError);
  });

  it('allowedMovements refleja la máquina de estados', () => {
    expect(allowedMovements('disponible')).toEqual([
      'salida',
      'envio_mantenimiento',
      'prestamo',
      'reporte_dano',
      'reporte_perdida',
      'baja',
      'inspeccion',
    ]);
    expect(allowedMovements('en_uso')).toEqual([
      'traslado',
      'devolucion',
      'envio_mantenimiento',
      'reporte_dano',
      'reporte_perdida',
      'inspeccion',
    ]);
    expect(allowedMovements('mantenimiento')).toEqual([
      'retorno_mantenimiento',
      'baja',
      'inspeccion',
    ]);
    expect(allowedMovements('baja')).toEqual([]);
  });
});
