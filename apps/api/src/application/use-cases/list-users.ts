import { toPublicUser, type PublicUser, type Role } from '../../domain/user/user.js';
import type { UserRepository } from '../ports/repositories.js';
import type { Actor } from '../ports/services.js';
import { authorize } from './authorize.js';

export class ListUsersUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute(actor: Actor, roles?: Role[]): Promise<PublicUser[]> {
    authorize(actor, 'user:read');
    const users = await this.users.list({ roles });
    return users.filter((u) => u.active).map(toPublicUser);
  }
}
