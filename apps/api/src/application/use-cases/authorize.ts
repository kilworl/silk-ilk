import { ForbiddenError } from '../../domain/shared/errors.js';
import { can, type Permission } from '../../domain/user/permissions.js';
import type { Actor } from '../ports/services.js';

export const authorize = (actor: Actor, permission: Permission): void => {
  if (!can(actor.role, permission)) {
    throw new ForbiddenError('No tienes permisos para esta acción.');
  }
};
