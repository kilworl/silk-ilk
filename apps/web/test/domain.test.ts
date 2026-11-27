import { describe, expect, it } from 'vitest';
import { assetQrPayload, isAssetStatus, isAssetType } from '@/domain/asset';
import { canManageAssets } from '@/domain/catalog';
import { wasRegisteredOffline } from '@/domain/movement';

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

  it('solo admin y bodega gestionan activos', () => {
    expect(canManageAssets('admin')).toBe(true);
    expect(canManageAssets('bodega')).toBe(true);
    expect(canManageAssets('campo')).toBe(false);
    expect(canManageAssets('cliente')).toBe(false);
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
