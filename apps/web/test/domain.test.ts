import { describe, expect, it } from 'vitest';
import { assetQrPayload, isAssetStatus, isAssetType } from '@/domain/asset';
import {
  canExport,
  canManageAssets,
  canManageUsers,
  canViewOperations,
  canRegisterMovements,
} from '@/domain/catalog';
import { wasRegisteredOffline } from '@/domain/movement';
import { canViewAudit, changesOf, describeEntity, type AuditEntry } from '@/domain/audit';
import { checkImportFile, groupErrorsByRow } from '@/domain/inventory-import';

describe('dominio web', () => {
  it('el QR codifica la URI estable que entiende la app móvil', () => {
    expect(assetQrPayload('AND-000001')).toBe('silk://asset/AND-000001');
  });

  it('valida estados y tipos que llegan por la URL', () => {
    expect(isAssetStatus('en_uso')).toBe(true);
    expect(isAssetStatus('robado')).toBe(false);
    expect(isAssetType('andamio')).toBe(true);
    expect(isAssetType(undefined)).toBe(false);
  });

  it('decide lo que se puede hacer por los permisos asignados, no por el rol', () => {
    const bodega = { permissions: ['asset:create', 'movement:create', 'asset:export'] };
    const campoConDespachos = { permissions: ['movement:create', 'dispatch:drive'] };
    const sinPermisos = { permissions: [] };
    expect(canManageAssets(bodega)).toBe(true);
    expect(canManageAssets(campoConDespachos)).toBe(false);
    expect(canManageUsers({ permissions: ['user:manage'] })).toBe(true);
    expect(canManageUsers(bodega)).toBe(false);
    expect(canRegisterMovements(campoConDespachos)).toBe(true);
    expect(canRegisterMovements(sinPermisos)).toBe(false);
    expect(canExport(bodega)).toBe(true);
    expect(canExport(campoConDespachos)).toBe(false);
    expect(canViewOperations(campoConDespachos)).toBe(true);
    expect(canViewOperations(sinPermisos)).toBe(false);
  });

  it('detecta movimientos sincronizados desde la cola offline', () => {
    expect(
      wasRegisteredOffline({
        occurredAt: '2026-12-01T10:00:00Z',
        recordedAt: '2026-12-01T10:00:05Z',
      }),
    ).toBe(false);
    expect(
      wasRegisteredOffline({
        occurredAt: '2026-12-01T10:00:00Z',
        recordedAt: '2026-12-01T12:00:00Z',
      }),
    ).toBe(true);
  });
});

describe('dominio web: carga masiva y auditoría', () => {
  it('agrupa errores de importación por fila', () => {
    const grouped = groupErrorsByRow([
      { row: 5, column: 'tipo', message: 'a' },
      { row: 2, column: 'nombre', message: 'b' },
      { row: 5, column: 'serial', message: 'c' },
    ]);
    expect(grouped.map(([row, errs]) => [row, errs.length])).toEqual([
      [2, 1],
      [5, 2],
    ]);
    expect(checkImportFile({ name: 'ok.xlsx', size: 100 })).toBeNull();
  });

  it('muestra solo los cambios relevantes de una edición', () => {
    const entry: AuditEntry = {
      id: 'e1',
      actorId: 'u1',
      actorName: 'Admin',
      actorRole: 'admin',
      action: 'project.update',
      entityType: 'project',
      entityId: 'p1-aaaa-bbbb',
      before: { name: 'Manga', active: true, updatedAt: 'a' },
      after: { name: 'Manga', active: false, updatedAt: 'b', code: 'OBR-001' },
      changedFields: ['active', 'updatedAt', 'code'],
      occurredAt: '2026-11-28T00:00:00Z',
    };
    expect(changesOf(entry).map((c) => c.field)).toEqual(['active', 'code']);
    expect(changesOf(entry)[0]).toEqual({ field: 'active', before: 'true', after: 'false' });
    expect(describeEntity(entry)).toBe('OBR-001');
    expect(canViewAudit({ permissions: ['audit:read'] })).toBe(true);
    expect(canViewAudit({ permissions: ['asset:read'] })).toBe(false);
  });
});

describe('dominio del rediseño v2', () => {
  it('agrupa los tipos de movimiento en familias de color', async () => {
    const { movementCategory } = await import('@/domain/movement');
    expect(movementCategory('envio_mantenimiento')).toBe('mantenimiento');
    expect(movementCategory('retorno_mantenimiento')).toBe('mantenimiento');
    expect(movementCategory('reporte_dano')).toBe('dano');
    expect(movementCategory('calibracion')).toBe('otro');
  });

  it('formatea meses y porcentajes del tablero', async () => {
    const { monthLabel, shareOf, assetsInField } = await import('@/domain/dashboard');
    expect(monthLabel('2026-12')).toBe('Dic 26');
    expect(shareOf(5, 10)).toBe(50);
    expect(shareOf(3, 0)).toBe(0);
    expect(
      assetsInField({
        disponible: 1,
        en_uso: 2,
        prestado: 3,
        mantenimiento: 0,
        danado: 0,
        perdido: 0,
        baja: 0,
      }),
    ).toBe(5);
  });

  it('las alertas siguen el mismo permiso que la API', async () => {
    const { canViewAlerts } = await import('@/domain/catalog');
    expect(canViewAlerts({ permissions: ['alert:read'] })).toBe(true);
    expect(canViewAlerts({ permissions: ['asset:read'] })).toBe(false);
  });
});
