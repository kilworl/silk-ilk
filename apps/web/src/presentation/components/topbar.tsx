import { ROLE_LABEL, type User } from '@/domain/catalog';
import { RolePill } from './role-pill';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

export function Topbar({ user }: { user: User }) {
  return (
    <header className="flex items-center justify-between gap-4 px-4 pt-4 md:px-8 md:pt-6 print:hidden">
      <div className="flex items-center gap-2">
        <span className="text-xl font-bold tracking-wide text-slate-900">SILK</span>
        <span className="hidden text-sm text-slate-400 sm:inline">
          Gestión de Activos · ILK Ingeniería
        </span>
      </div>
      <div className="flex items-center gap-3">
        <RolePill role={user.role} />
        <div className="flex items-center gap-2">
          <div className="hidden text-right leading-tight md:block">
            <p className="text-sm font-medium text-slate-900">{user.name}</p>
            <p className="text-xs text-slate-500">{ROLE_LABEL[user.role]}</p>
          </div>
          <span
            className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-blue-700 text-sm font-semibold text-white shadow"
            aria-hidden
          >
            {initials(user.name)}
          </span>
        </div>
      </div>
    </header>
  );
}
