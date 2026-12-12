import { ForbiddenError } from '../../domain/shared/errors.js';
import { ROLE_PERMISSIONS, type Permission } from '../../domain/user/permissions.js';
import type { Actor } from '../ports/services.js';

export const hasPermission = (actor: Actor, permission: Permission): boolean =>
  (actor.permissions ?? ROLE_PERMISSIONS[actor.role]).includes(permission);

export const authorize = (actor: Actor, permission: Permission): void => {
  if (!hasPermission(actor, permission)) {
    throw new ForbiddenError('No tienes permisos para esta acción.');
  }
};
