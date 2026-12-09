import { ROLES, type Role } from '@/domain/catalog';
import { ROLE_STYLE } from '../theme/tokens';

const SHORT: Record<Role, string> = {
  admin: 'Admin',
  bodega: 'Bodega',
  campo: 'Campo',
  cliente: 'Cliente',
};

/**
 * Indicador del rol con el que se inició sesión. Es solo visual: no cambia de rol ni
 * otorga permisos (eso lo decide la sesión y la API).
 */
export function RolePill({ role }: { role: Role }) {
  return (
    <div
      className="hidden items-center rounded-full border border-slate-200 bg-white p-1 text-xs font-medium text-slate-400 shadow-sm sm:flex"
      aria-label={`Rol actual: ${SHORT[role]}`}
    >
      {ROLES.map((r) => (
        <span
          key={r}
          className={`rounded-full px-3 py-1 ${r === role ? ROLE_STYLE[r] : ''}`}
          aria-current={r === role ? 'true' : undefined}
        >
          {SHORT[r]}
        </span>
      ))}
    </div>
  );
}

export function RoleBadge({ role }: { role: Role }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${ROLE_STYLE[role]}`}
    >
      {SHORT[role]}
    </span>
  );
}
