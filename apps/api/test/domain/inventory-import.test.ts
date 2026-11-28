import { describe, expect, it } from 'vitest';
import {
  assertImportHeaders,
  normalizeHeader,
  parseAssetType,
  validateImportRows,
} from '../../src/domain/asset/inventory-import.js';
import { ValidationError } from '../../src/domain/shared/errors.js';

const row = (n: number, values: Record<string, string>) => ({ row: n, values });

describe('Carga masiva: reglas de dominio', () => {
  it('normaliza encabezados y tipos escritos a mano', () => {
    expect(normalizeHeader(' Ubicación ')).toBe('ubicacion');
    expect(normalizeHeader('NOMBRE')).toBe('nombre');
    expect(normalizeHeader('Código')).toBeNull();
    expect(parseAssetType('ANDAMIOS')).toBe('andamio');
    expect(parseAssetType('her')).toBe('herramienta');
    expect(parseAssetType('grúa')).toBeNull();
  });

  it('exige las columnas obligatorias', () => {
    expect(() => assertImportHeaders(['Tipo', 'Marca'])).toThrow(/Nombre/);
    expect(() => assertImportHeaders(['tipo', 'Nombre'])).not.toThrow();
  });

  it('reporta errores por fila y por columna sin detenerse en el primero', () => {
    const result = validateImportRows(
      [
        row(2, { Tipo: 'andamio', Nombre: 'Cuerpo andamio 1.5 m', Serial: 'S-1' }),
        row(3, { Tipo: 'grúa', Nombre: 'X' }),
        row(4, { Tipo: 'equipo', Nombre: 'Planta eléctrica', Serial: 's-1' }),
        row(5, { Tipo: '', Nombre: '', Marca: '' }),
        row(6, { Tipo: 'herramienta', Nombre: 'Pulidora', Serial: 'EXISTE-9' }),
      ],
      new Set(['EXISTE-9']),
    );
    expect(result.totalRows).toBe(4);
    expect(result.valid.map((v) => v.row)).toEqual([2]);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ row: 3, column: 'tipo' }),
        expect.objectContaining({ row: 3, column: 'nombre' }),
        expect.objectContaining({
          row: 4,
          column: 'serial',
          message: expect.stringMatching(/fila 2/),
        }),
        expect.objectContaining({
          row: 6,
          column: 'serial',
          message: expect.stringMatching(/Ya existe/),
        }),
      ]),
    );
  });

  it('rechaza archivos sin datos', () => {
    expect(() => validateImportRows([row(2, { Tipo: '', Nombre: '' })])).toThrow(ValidationError);
  });
});
