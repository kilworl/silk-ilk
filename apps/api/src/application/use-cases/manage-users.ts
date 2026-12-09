import { ConflictError, NotFoundError, ValidationError } from '../../domain/shared/errors.js';
import {
  applyUserPatch,
  createUser,
  toPublicUser,
  type NewUserProps,
  type PublicUser,
  type UserPatch,
} from '../../domain/user/user.js';
import type { UserProjectsRepository, UserRepository } from '../ports/repositories.js';
import type { Actor, Clock, IdGenerator, PasswordHasher } from '../ports/services.js';
import type { AuditTrail } from '../services/audit-trail.js';
import { authorize } from './authorize.js';

export class CreateUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly audit: AuditTrail,
  ) {}

  async execute(actor: Actor, props: NewUserProps): Promise<PublicUser> {
    authorize(actor, 'user:manage');
    const email = props.email.trim().toLowerCase();
    if (await this.users.findByEmail(email)) {
      throw new ConflictError('Ya existe un usuario con ese correo.');
    }
    const user = createUser(
      this.ids.next(),
      props,
      await this.hasher.hash(props.password),
      this.clock.now(),
    );
    await this.users.create(user);
    const created = toPublicUser(user);
    await this.audit.record(actor, {
      action: 'user.create',
      entityType: 'user',
      entityId: user.id,
      after: created,
    });
    return created;
  }
}

export class UpdateUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly audit: AuditTrail,
  ) {}

  async execute(actor: Actor, id: string, patch: UserPatch): Promise<PublicUser> {
    authorize(actor, 'user:manage');
    const current = await this.users.findById(id);
    if (!current) throw new NotFoundError('Usuario no encontrado.');
    if (id === actor.id && patch.active === false) {
      throw new ValidationError('No puedes desactivar tu propia cuenta.');
    }
    if (id === actor.id && patch.role && patch.role !== current.role) {
      throw new ValidationError('No puedes cambiarte el rol a ti mismo.');
    }
    const passwordHash = patch.password ? await this.hasher.hash(patch.password) : undefined;
    const updated = applyUserPatch(current, patch, passwordHash);
    await this.users.update(updated);
    const result = toPublicUser(updated);
    await this.audit.record(actor, {
      action: 'user.update',
      entityType: 'user',
      entityId: id,
      before: toPublicUser(current),
      // El hash nunca se guarda; solo se deja constancia de que hubo cambio de clave.
      after: { ...result, ...(patch.password ? { passwordChanged: true } : {}) },
    });
    return result;
  }
}

export class ManageUserProjectsUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly userProjects: UserProjectsRepository,
  ) {}

  async get(actor: Actor, userId: string): Promise<string[]> {
    authorize(actor, 'user:manage');
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundError('Usuario no encontrado.');
    return this.userProjects.listProjectIds(userId);
  }

  async set(actor: Actor, userId: string, projectIds: string[]): Promise<string[]> {
    authorize(actor, 'user:manage');
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundError('Usuario no encontrado.');
    const unique = [...new Set(projectIds)];
    await this.userProjects.setProjectIds(userId, unique);
    return unique;
  }
}
