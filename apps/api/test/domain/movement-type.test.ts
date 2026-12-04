import { describe, expect, it } from 'vitest';
import { ASSET_STATUSES, createAsset, type Asset } from '../../src/domain/asset/asset.js';
import { planMovement, type MovementRequest } from '../../src/domain/movement/movement.js';
import {
  allowedMovementTypes,
  applyMovementTypePatch,
  assertEvidence,
  BUILT_IN_MOVEMENT_TYPES,
  createMovementType,
  findMovementType,
} from '../../src/domain/movement/movement-type.js';
import {
  ConflictError,
  InvalidTransitionError,
  ValidationError,
} from '../../src/domain/shared/errors.js';

const now = new Date('2026-12-01T12:00:00Z');
const ids = { movementId: 'mov-1', performedById: 'user-1' };
const available = (): Asset =>
  createAsset('asset-1', 'HER-000001', { type: 'herramienta', name: 'Taladro percutor' }, now);
const withStatus = (status: Asset['status'], extra: Partial<Asset> = {}): Asset => ({
  ...available(),
  status,
  ...extra,
});
const req = (overrides: Partial<MovementRequest>): MovementRequest => ({
  clientId: 'c1',
  type: 'salida',
  occurredAt: now,
  ...overrides,
});
const plan = (
  asset: Asset,
  request: MovementRequest,
  catalog?: Parameters<typeof planMovement>[4],
) => planMovement(asset, request, ids, now, catalog);

describe('catálogo de tipos del sistema', () => {
  it('cada tipo es coherente: estados válidos y sin salir de "baja"', () => {
    const codes = new Set<string>();
    for (const t of BUILT_IN_MOVEMENT_TYPES) {
      expect(codes.has(t.code)).toBe(false);
      codes.add(t.code);
      expect(t.system).toBe(true);
      expect(t.fromStatuses.length).toBeGreaterThan(0);
      expect(t.fromStatuses).not.toContain('baja');
      for (const s of t.fromStatuses) expect(ASSET_STATUSES).toContain(s);
      if (t.toStatus) expect(ASSET_STATUSES).toContain(t.toStatus);
    }
    expect(codes.size).toBe(11);
  });

  it('todo estado salvo "baja" tiene al menos una salida posible', () => {
    for (const status of ASSET_STATUSES.filter((s) => s !== 'baja')) {
      expect(allowedMovementTypes(BUILT_IN_MOVEMENT_TYPES, status).length).toBeGreaterThan(0);
    }
    expect(allowedMovementTypes(BUILT_IN_MOVEMENT_TYPES, 'baja')).toEqual([]);
  });
});

describe('tipos fijos nuevos', () => {
  it('préstamo: pasa a prestado con responsable, proyecto opcional', () => {
    const { asset, movement } = plan(available(), req({ type: 'prestamo', responsibleId: 'u1' }));
    expect(asset).toMatchObject({
      status: 'prestado',
      currentResponsibleId: 'u1',
      currentProjectId: null,
    });
    expect(movement).toMatchObject({ fromStatus: 'disponible', toStatus: 'prestado' });
    expect(() => plan(available(), req({ type: 'prestamo' }))).toThrow(ValidationError);
  });

  it('préstamo conserva la fecha pactada y la devolución lo regresa a bodega', () => {
    const due = new Date('2026-12-10T00:00:00Z');
    const loaned = plan(
      available(),
      req({ type: 'prestamo', responsibleId: 'u1', expectedReturnAt: due }),
    ).asset;
    expect(loaned.expectedReturnAt).toEqual(due);
    const later = new Date(now.getTime() + 60_000);
    const back = plan(loaned, req({ type: 'devolucion', occurredAt: later }));
    expect(back.asset).toMatchObject({
      status: 'disponible',
      currentResponsibleId: null,
      expectedReturnAt: null,
      location: 'Bodega',
    });
  });

  it('un prestado no se puede volver a prestar ni mandar directo a mantenimiento', () => {
    const loaned = withStatus('prestado', { currentResponsibleId: 'u1' });
    expect(() => plan(loaned, req({ type: 'prestamo', responsibleId: 'u1' }))).toThrow(
      InvalidTransitionError,
    );
    expect(() => plan(loaned, req({ type: 'envio_mantenimiento' }))).toThrow(
      InvalidTransitionError,
    );
  });

  it('pérdida y recuperación: perdido libera la asignación y recuperación lo deja disponible', () => {
    const inUse = withStatus('en_uso', { currentProjectId: 'p1', currentResponsibleId: 'u1' });
    const lost = plan(inUse, req({ type: 'reporte_perdida', notes: 'Se cayó del camión' }));
    expect(lost.asset).toMatchObject({
      status: 'perdido',
      currentProjectId: null,
      currentResponsibleId: null,
    });
    expect(lost.movement).toMatchObject({ fromProjectId: 'p1', toStatus: 'perdido' });
    const later = new Date(now.getTime() + 60_000);
    const found = plan(lost.asset, req({ type: 'recuperacion', occurredAt: later }));
    expect(found.asset.status).toBe('disponible');
    expect(() => plan(lost.asset, req({ type: 'salida', occurredAt: later }))).toThrow(
      InvalidTransitionError,
    );
  });

  it('daño lleva a "dañado" y de ahí solo a mantenimiento o baja', () => {
    const damaged = plan(available(), req({ type: 'reporte_dano' })).asset;
    expect(damaged.status).toBe('danado');
    const later = new Date(now.getTime() + 60_000);
    const inRepair = plan(damaged, req({ type: 'envio_mantenimiento', occurredAt: later }));
    expect(inRepair.asset.status).toBe('mantenimiento');
    expect(plan(damaged, req({ type: 'baja', occurredAt: later })).asset.status).toBe('baja');
    expect(() => plan(damaged, req({ type: 'devolucion', occurredAt: later }))).toThrow(
      InvalidTransitionError,
    );
  });

  it('baja es terminal', () => {
    const retired = plan(available(), req({ type: 'baja', notes: 'Obsoleto' })).asset;
    expect(retired.status).toBe('baja');
    const later = new Date(now.getTime() + 60_000);
    for (const t of BUILT_IN_MOVEMENT_TYPES) {
      expect(() =>
        plan(retired, req({ type: t.code, occurredAt: later, projectId: 'p', responsibleId: 'u' })),
      ).toThrow(InvalidTransitionError);
    }
  });

  it('inspección no cambia estado ni asignación pero deja el movimiento y avanza la versión', () => {
    const inUse = withStatus('en_uso', {
      currentProjectId: 'p1',
      currentResponsibleId: 'u1',
      location: 'Torre 2',
      expectedReturnAt: new Date('2026-12-20T00:00:00Z'),
    });
    const { asset, movement } = plan(inUse, req({ type: 'inspeccion', notes: 'Todo en orden' }));
    expect(asset).toMatchObject({
      status: 'en_uso',
      currentProjectId: 'p1',
      currentResponsibleId: 'u1',
      location: 'Torre 2',
      expectedReturnAt: new Date('2026-12-20T00:00:00Z'),
      version: inUse.version + 1,
    });
    expect(movement).toMatchObject({ fromStatus: 'en_uso', toStatus: 'en_uso', toProjectId: 'p1' });
    // en bodega no reinicia la ubicación
    expect(
      plan(withStatus('disponible', { location: 'Estante 4' }), req({ type: 'inspeccion' })).asset
        .location,
    ).toBe('Estante 4');
  });

  it('los reportes con evidencia exigen fotos', () => {
    const damage = findMovementType(BUILT_IN_MOVEMENT_TYPES, 'reporte_dano')!;
    expect(() => assertEvidence(damage, 0)).toThrow(ValidationError);
    expect(() => assertEvidence(damage, 1)).not.toThrow();
    const lost = findMovementType(BUILT_IN_MOVEMENT_TYPES, 'reporte_perdida')!;
    expect(() => assertEvidence(lost, 0)).not.toThrow();
  });
});

describe('tipos personalizados', () => {
  const props = {
    code: 'Revision_Seguridad',
    name: ' Revisión de seguridad ',
    description: ' Antes de usar en altura ',
    fromStatuses: ['en_uso', 'disponible'] as Asset['status'][],
    toStatus: null,
    requiresResponsible: true,
    requiresPhotos: true,
  };

  it('normaliza código, nombre y orden de estados', () => {
    const type = createMovementType('id-1', props);
    expect(type).toMatchObject({
      id: 'id-1',
      code: 'revision_seguridad',
      name: 'Revisión de seguridad',
      description: 'Antes de usar en altura',
      fromStatuses: ['disponible', 'en_uso'],
      toStatus: null,
      requiresProject: false,
      requiresResponsible: true,
      requiresPhotos: true,
      system: false,
      active: true,
    });
  });

  it.each([
    ['código corto', { code: 'ab' }],
    ['código con espacios', { code: 'mi tipo' }],
    ['código que empieza por número', { code: '1tipo' }],
    ['código de un tipo del sistema', { code: 'salida' }],
    ['nombre muy corto', { name: 'ab' }],
    ['sin estados de origen', { fromStatuses: [] }],
    ['saliendo de baja', { fromStatuses: ['baja' as const] }],
    ['estado inválido', { toStatus: 'volando' as never }],
    ['a "en uso" sin pedir proyecto y responsable', { toStatus: 'en_uso' as const }],
    ['a "prestado" sin responsable', { toStatus: 'prestado' as const, requiresResponsible: false }],
    [
      'pide proyecto pero libera el activo',
      { toStatus: 'disponible' as const, requiresProject: true },
    ],
  ])('rechaza %s', (_label, override) => {
    expect(() => createMovementType('id', { ...props, ...override })).toThrow(ValidationError);
  });

  it('a "en uso" es válido si exige proyecto y responsable', () => {
    const type = createMovementType('id', {
      ...props,
      code: 'asignar_obra',
      fromStatuses: ['disponible'],
      toStatus: 'en_uso',
      requiresProject: true,
      requiresResponsible: true,
    });
    expect(type.toStatus).toBe('en_uso');
  });

  it('editar: cambia campos, mantiene el código y valida de nuevo', () => {
    const type = createMovementType('id-1', props);
    const edited = applyMovementTypePatch(type, {
      name: 'Revisión',
      requiresPhotos: false,
      active: false,
    });
    expect(edited).toMatchObject({
      code: type.code,
      name: 'Revisión',
      requiresPhotos: false,
      active: false,
    });
    expect(() => applyMovementTypePatch(type, { fromStatuses: [] })).toThrow(ValidationError);
    expect(() => applyMovementTypePatch(type, { toStatus: 'en_uso' })).toThrow(ValidationError);
  });

  it('los tipos del sistema no se editan', () => {
    const salida = findMovementType(BUILT_IN_MOVEMENT_TYPES, 'salida')!;
    expect(() => applyMovementTypePatch(salida, { name: 'Otra cosa' })).toThrow(ValidationError);
  });

  it('el catálogo mezcla tipos y respeta el estado activo', () => {
    const custom = createMovementType('id-1', { ...props, code: 'revision', toStatus: null });
    const catalog = [...BUILT_IN_MOVEMENT_TYPES, custom];
    expect(allowedMovementTypes(catalog, 'en_uso').map((t) => t.code)).toContain('revision');
    expect(allowedMovementTypes(catalog, 'perdido').map((t) => t.code)).not.toContain('revision');
    const inactive = { ...custom, active: false };
    expect(
      allowedMovementTypes([...BUILT_IN_MOVEMENT_TYPES, inactive], 'en_uso').map((t) => t.code),
    ).not.toContain('revision');
  });

  it('planMovement aplica un tipo personalizado (resultado, requisitos, conflicto)', () => {
    const custom = createMovementType('id-2', {
      code: 'cuarentena',
      name: 'Cuarentena',
      fromStatuses: ['disponible', 'en_uso'],
      toStatus: 'mantenimiento',
      requiresResponsible: true,
    });
    const catalog = [...BUILT_IN_MOVEMENT_TYPES, custom];
    expect(() => plan(available(), req({ type: 'cuarentena' }), catalog)).toThrow(ValidationError);
    const { asset } = plan(available(), req({ type: 'cuarentena', responsibleId: 'u1' }), catalog);
    expect(asset).toMatchObject({ status: 'mantenimiento', currentResponsibleId: null });
    // sin catálogo personalizado el código no existe
    expect(() => plan(available(), req({ type: 'cuarentena', responsibleId: 'u1' }))).toThrow(
      ValidationError,
    );
    // desactivado
    expect(() =>
      plan(available(), req({ type: 'cuarentena', responsibleId: 'u1' }), [
        ...BUILT_IN_MOVEMENT_TYPES,
        { ...custom, active: false },
      ]),
    ).toThrow(/desactivado/);
    // conflicto offline sigue aplicando
    const recent = withStatus('disponible', { lastMovementAt: new Date(now.getTime() + 1000) });
    expect(() => plan(recent, req({ type: 'cuarentena', responsibleId: 'u1' }), catalog)).toThrow(
      ConflictError,
    );
  });
});
