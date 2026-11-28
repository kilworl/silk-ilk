import { toPublicUser, type PublicUser, type Role } from '../../domain/user/user.js';
import type { UserRepository } from '../ports/repositories.js';
import type { Actor } from '../ports/services.js';
import { authorize } from './authorize.js';

export class ListUsersUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute(
    actor: Actor,
    options: { roles?: Role[]; includeInactive?: boolean } = {},
  ): Promise<PublicUser[]> {
    authorize(actor, 'user:read');
    if (options.includeInactive) authorize(actor, 'user:manage');
    const users = await this.users.list({
      roles: options.roles,
      includeInactive: options.includeInactive,
    });
    return users.filter((u) => options.includeInactive || u.active).map(toPublicUser);
  }
}
