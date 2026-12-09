import { createDatabase } from '../src/infrastructure/db/client.js';
import { DrizzleMovementRepository } from '../src/infrastructure/repositories/drizzle-movement-repository.js';
import { DrizzleAssetRepository } from '../src/infrastructure/repositories/drizzle-asset-repository.js';
import { readFileSync } from 'node:fs';
const { db, pool } = createDatabase(
  readFileSync('/tmp/silkenv/nube/neon-database-url', 'utf8').trim(),
  2,
);
const m = new DrizzleMovementRepository(db);
const a = new DrizzleAssetRepository(db);
console.log(await m.countByMonth(new Date('2026-01-01'), 'America/Bogota'));
console.log(await m.countByType(new Date('2026-01-01')));
console.log(await a.countByProject());
const l = await m.list({ limit: 2, type: 'salida' });
console.log(l.total, l.items.length);
await pool.end();
