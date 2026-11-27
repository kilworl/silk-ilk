import { describe, expect, it } from 'vitest';
import { createAsset, formatAssetCode, parseAssetQr } from '../../src/domain/asset/asset.js';
import { ValidationError } from '../../src/domain/shared/errors.js';

const now = new Date('2026-12-01T12:00:00Z');

describe('Asset', () => {
  it('formatea el código con prefijo por tipo y 6 dígitos', () => {
    expect(formatAssetCode('andamio', 7)).toBe('AND-000007');
    expect(formatAssetCode('herramienta', 123456)).toBe('HER-123456');
  });

  it('rechaza secuencias inválidas', () => {
    expect(() => formatAssetCode('equipo', 0)).toThrow(ValidationError);
  });

  it('crea un activo disponible en bodega por defecto', () => {
    const asset = createAsset(
      'id-1',
      'HER-000001',
      { type: 'herramienta', name: '  Taladro DeWalt ' },
      now,
    );
    expect(asset).toMatchObject({
      status: 'disponible',
      name: 'Taladro DeWalt',
      location: 'Bodega',
      version: 0,
      currentProjectId: null,
    });
  });

  it('valida el nombre', () => {
    expect(() => createAsset('id', 'HER-000001', { type: 'herramienta', name: 'ab' }, now)).toThrow(
      ValidationError,
    );
  });

  it.each([
    ['AND-000123', 'AND-000123'],
    ['  and-000123 ', 'AND-000123'],
    ['silk://asset/HER-000001', 'HER-000001'],
    ['https://otro-sitio.com', null],
    ['AND-12', null],
  ])('parseAssetQr(%s) → %s', (raw, expected) => {
    expect(parseAssetQr(raw)).toBe(expected);
  });
});
