import { describe, expect, it } from 'vitest';
import type { Actor } from '../../src/application/ports/services.js';
import { ExportInventoryUseCase } from '../../src/application/use-cases/export-reports.js';
import {
  CreateUserUseCase,
  UpdateUserUseCase,
} from '../../src/application/use-cases/manage-users.js';
import { PresignUploadUseCase } from '../../src/application/use-cases/presign-upload.js';
import {
  CreateProjectUseCase,
  UpdateProjectUseCase,
} from '../../src/application/use-cases/projects.js';
import { RegisterMovementUseCase } from '../../src/application/use-cases/register-movement.js';
import { CreateAssetUseCase } from '../../src/application/use-cases/create-asset.js';
import { ForbiddenError, ValidationError } from '../../src/domain/shared/errors.js';
import { buildObjectKey } from '../../src/domain/movement/photo.js';
import { toPublicUser } from '../../src/domain/user/user.js';
import {
  FixedClock,
  InMemoryAssetRepository,
  makeMovementTypes,
  InMemoryMovementRepository,
  InMemoryProjectRepository,
  InMemoryUserRepository,
  MemoryObjectStorage,
  SequentialIds,
  fakeHasher,
  fakeImages,
  fakeRenderer,
  makeProject,
  makeUser,
  makeAudit,
} from '../support/in-memory.js';

const PROJECT_ID = '11111111-1111-4111-8111-111111111111';
const FIELD_ID = '22222222-2222-4222-8222-222222222222';
const admin: Actor = { id: 'admin-1', role: 'admin' };
const campo: Actor = { id: FIELD_ID, role: 'campo' };
const bodega: Actor = { id: 'bodega-1', role: 'bodega' };

const setup = () => {
  const assets = new InMemoryAssetRepository();
  const movements = new InMemoryMovementRepository(assets);
  const projects = new InMemoryProjectRepository();
  const users = new InMemoryUserRepository();
  const clock = new FixedClock();
  const ids = new SequentialIds();
  const storage = new MemoryObjectStorage();
  const audit = makeAudit(clock);
  projects.items.set(PROJECT_ID, makeProject(PROJECT_ID));
  users.items.set(FIELD_ID, makeUser({ id: FIELD_ID, role: 'campo' }));
  users.items.set(admin.id, makeUser({ id: admin.id, role: 'admin' }));
  return {
    assets,
    movements,
    projects,
    users,
    clock,
    ids,
    storage,
    auditLog: audit.log,
    createAsset: new CreateAssetUseCase(assets, ids, clock, audit.trail),
    register: new RegisterMovementUseCase(
      assets,
      movements,
      projects,
      users,
      ids,
      clock,
      audit.trail,
      makeMovementTypes().catalog,
      storage,
      fakeImages,
    ),
    presign: new PresignUploadUseCase(storage, ids),
    createUser: new CreateUserUseCase(users, fakeHasher, ids, clock, audit.trail),
    updateUser: new UpdateUserUseCase(users, fakeHasher, audit.trail),
    createProject: new CreateProjectUseCase(projects, ids, clock, audit.trail),
    updateProject: new UpdateProjectUseCase(projects, audit.trail),
    exportInventory: new ExportInventoryUseCase(assets, fakeRenderer, async () => ({
      projects: await projects.list(),
      users: [...users.items.values()].map(toPublicUser),
    })),
  };
};

describe('Evidencias, usuarios y exportación', () => {
  it('presigna una carga y registra el movimiento con miniatura', async () => {
    const ctx = setup();
    const signed = await ctx.presign.execute(campo, { contentType: 'image/jpeg', byteSize: 1200 });
    expect(signed.key.startsWith(`evidence/${FIELD_ID}/`)).toBe(true);
    await ctx.storage.putObject(signed.key, Buffer.from('fake-jpeg'), 'image/jpeg');

    const asset = await ctx.createAsset.execute(bodega, {
      type: 'andamio',
      name: 'Cuerpo andamio',
    });
    const { movement } = await ctx.register.execute(campo, {
      clientId: 'aaaaaaaa-0000-4000-8000-000000000010',
      assetId: asset.id,
      type: 'salida',
      projectId: PROJECT_ID,
      responsibleId: FIELD_ID,
      occurredAt: ctx.clock.now(),
      photoKeys: [signed.key],
    });
    expect(movement.photos).toHaveLength(1);
    expect(movement.photos[0]?.thumbKey).toBe(signed.key.replace('.jpg', '.thumb.jpg'));
    expect(ctx.storage.objects.has(movement.photos[0]!.thumbKey)).toBe(true);
  });

  it('rechaza evidencias de otro usuario', async () => {
    const ctx = setup();
    const asset = await ctx.createAsset.execute(bodega, { type: 'herramienta', name: 'Taladro' });
    const foreign = buildObjectKey(
      '99999999-9999-4999-8999-999999999999',
      'aaaaaaaa-0000-4000-8000-000000000099',
      'image/jpeg',
    );
    await expect(
      ctx.register.execute(campo, {
        clientId: 'aaaaaaaa-0000-4000-8000-000000000011',
        assetId: asset.id,
        type: 'salida',
        projectId: PROJECT_ID,
        responsibleId: FIELD_ID,
        occurredAt: ctx.clock.now(),
        photoKeys: [foreign],
      }),
    ).rejects.toThrow(ValidationError);
  });

  it('solo el admin crea y desactiva usuarios, y no puede desactivarse a sí mismo', async () => {
    const ctx = setup();
    await expect(
      ctx.createUser.execute(bodega, {
        name: 'Nuevo',
        email: 'nuevo@silk.test',
        role: 'campo',
        password: 'secreto123',
      }),
    ).rejects.toThrow(ForbiddenError);

    const created = await ctx.createUser.execute(admin, {
      name: 'Ana Bodega',
      email: ' ANA@silk.test ',
      role: 'bodega',
      password: 'secreto123',
    });
    expect(created.email).toBe('ana@silk.test');
    expect(ctx.users.items.get(created.id)?.passwordHash).toBe('hashed:secreto123');

    await expect(ctx.updateUser.execute(admin, admin.id, { active: false })).rejects.toThrow(
      ValidationError,
    );
    const updated = await ctx.updateUser.execute(admin, created.id, { active: false });
    expect(updated.active).toBe(false);
  });

  it('el admin actualiza un proyecto', async () => {
    const ctx = setup();
    const project = await ctx.createProject.execute(admin, { code: 'obr-010', name: 'Muelle 10' });
    const updated = await ctx.updateProject.execute(admin, project.id, {
      active: false,
      location: 'Bosque',
    });
    expect(updated).toMatchObject({ code: 'OBR-010', active: false, location: 'Bosque' });
  });

  it('exporta el inventario en Excel y PDF', async () => {
    const ctx = setup();
    await ctx.createAsset.execute(bodega, { type: 'equipo', name: 'Mezcladora' });
    const xlsx = await ctx.exportInventory.execute(admin, 'xlsx', {});
    const pdf = await ctx.exportInventory.execute(admin, 'pdf', {});
    expect(xlsx.contentType).toContain('spreadsheet');
    expect(xlsx.body.toString()).toContain('xlsx:Inventario SILK:1');
    expect(pdf.body.toString()).toContain('pdf:Inventario SILK:1');
    await expect(ctx.exportInventory.execute(campo, 'xlsx', {})).rejects.toThrow(ForbiddenError);
  });
});
