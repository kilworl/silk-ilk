import { ROLE_LABEL, type User } from '@/domain/catalog';
import { NotificationsBell } from './notifications-bell';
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
    <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200/60 bg-[#f5f7fb]/80 px-4 py-3 backdrop-blur-xl md:border-b-0 md:bg-transparent md:px-8 md:pb-2 md:pt-6 md:backdrop-blur-none print:hidden">
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 text-sm font-extrabold text-white shadow-md shadow-blue-600/25 md:hidden">
          S
        </span>
        <div>
          <span className="text-lg font-bold tracking-tight text-slate-900 md:text-xl">SILK</span>
          <span className="ml-2 hidden text-sm text-slate-400 sm:inline">
            Gestión de Activos · ILK Ingeniería
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2.5 md:gap-3">
        <NotificationsBell />
        <RolePill role={user.role} />
        <div className="flex items-center gap-2">
          <div className="hidden text-right leading-tight md:block">
            <p className="text-sm font-medium text-slate-900">{user.name}</p>
            <p className="text-xs text-slate-500">{ROLE_LABEL[user.role]}</p>
          </div>
          <span
            className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-xs font-semibold text-white shadow-sm ring-2 ring-white md:h-10 md:w-10 md:text-sm"
            aria-hidden
          >
            {initials(user.name)}
          </span>
        </div>
      </div>
    </header>
  );
}
