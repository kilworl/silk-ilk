import { describe, expect, it } from 'vitest';
import {
  fillMonthly,
  monthKeys,
  monthOf,
  startOfDay,
  startOfMonthWindow,
} from '../../src/domain/dashboard/dashboard.js';

describe('Tablero: rangos en hora de Colombia', () => {
  const now = new Date('2026-12-09T03:30:00Z'); // 8 dic 22:30 en Bogotá

  it('startOfDay usa la medianoche local, no la de UTC', () => {
    expect(startOfDay(now, 'America/Bogota').toISOString()).toBe('2026-12-08T05:00:00.000Z');
    expect(startOfDay(now, 'UTC').toISOString()).toBe('2026-12-09T00:00:00.000Z');
  });

  it('startOfMonthWindow y monthKeys cubren los últimos meses cruzando de año', () => {
    expect(startOfMonthWindow(now, 6, 'America/Bogota').toISOString()).toBe(
      '2026-07-01T05:00:00.000Z',
    );
    expect(monthKeys(new Date('2026-02-10T12:00:00Z'), 3, 'America/Bogota')).toEqual([
      '2025-12',
      '2026-01',
      '2026-02',
    ]);
  });

  it('fillMonthly completa los meses vacíos con cero', () => {
    expect(
      fillMonthly(['2026-10', '2026-11', '2026-12'], [{ month: '2026-11', total: 4 }]),
    ).toEqual([
      { month: '2026-10', total: 0 },
      { month: '2026-11', total: 4 },
      { month: '2026-12', total: 0 },
    ]);
  });

  it('monthOf asigna el mes según la zona horaria', () => {
    expect(monthOf(new Date('2026-12-01T03:00:00Z'), 'America/Bogota')).toBe('2026-11');
  });
});
