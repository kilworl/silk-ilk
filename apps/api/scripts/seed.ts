import { randomUUID } from 'node:crypto';
import { createDatabase } from '../src/infrastructure/db/client.js';
import { projects, users } from '../src/infrastructure/db/schema.js';
import { BcryptPasswordHasher } from '../src/infrastructure/security/bcrypt-password-hasher.js';

/** Datos demo para desarrollo local. No usar en producción. */
const url = process.env.DATABASE_URL;
const password = process.env.SEED_DEFAULT_PASSWORD;
if (!url) throw new Error('DATABASE_URL no está definida.');
if (!password || password.length < 8) {
  throw new Error(
    'Define SEED_DEFAULT_PASSWORD (mínimo 8 caracteres) para crear los usuarios demo.',
  );
}

const { db, pool } = createDatabase(url);
const passwordHash = await new BcryptPasswordHasher(10).hash(password);

await db
  .insert(users)
  .values([
    {
      id: randomUUID(),
      name: 'Administrador ILK',
      email: 'admin@silk.local',
      role: 'admin',
      passwordHash,
    },
    {
      id: randomUUID(),
      name: 'Bodega Central',
      email: 'bodega@silk.local',
      role: 'bodega',
      passwordHash,
    },
    {
      id: randomUUID(),
      name: 'Residente de Obra',
      email: 'campo@silk.local',
      role: 'campo',
      passwordHash,
    },
    {
      id: randomUUID(),
      name: 'Cliente Demo',
      email: 'cliente@silk.local',
      role: 'cliente',
      passwordHash,
    },
  ])
  .onConflictDoNothing({ target: users.email });

await db
  .insert(projects)
  .values([
    {
      id: randomUUID(),
      code: 'OBR-001',
      name: 'Edificio Manga Plaza',
      client: 'Constructora Demo',
      location: 'Manga, Cartagena',
    },
    {
      id: randomUUID(),
      code: 'OBR-002',
      name: 'Bodega Mamonal',
      client: 'Industrial Demo',
      location: 'Mamonal, Cartagena',
    },
  ])
  .onConflictDoNothing({ target: projects.code });

await pool.end();
console.log('✔ Datos demo creados (usuarios *@silk.local, proyectos OBR-001 y OBR-002)');
