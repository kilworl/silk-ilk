import { describe, expect, it } from 'vitest';
import { diffSnapshots, snapshot } from '../../src/domain/audit/audit-entry.js';

describe('Bitácora: fotografías de entidades', () => {
  it('quita secretos y serializa fechas', () => {
    const snap = snapshot({
      id: 'u1',
      passwordHash: 'x',
      password: 'y',
      createdAt: new Date('2026-11-28T00:00:00Z'),
      nested: { token: 't', when: new Date('2026-01-01T00:00:00Z') },
    });
    expect(snap).toEqual({
      id: 'u1',
      createdAt: '2026-11-28T00:00:00.000Z',
      nested: { when: '2026-01-01T00:00:00.000Z' },
    });
  });

  it('calcula los campos que cambiaron', () => {
    expect(diffSnapshots({ a: 1, b: 2 }, { a: 1, b: 3, c: 4 })).toEqual(['b', 'c']);
    expect(diffSnapshots(null, { a: 1 })).toEqual(['a']);
  });
});
