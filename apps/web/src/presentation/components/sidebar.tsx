import Link from 'next/link';
import { canManageCatalog, ROLE_LABEL, type User } from '@/domain/catalog';
import { logoutAction } from '../actions/auth-actions';

const NAV = [
  { href: '/inventario', label: 'Inventario' },
  { href: '/alertas', label: 'Alertas' },
  { href: '/etiquetas', label: 'Etiquetas QR' },
];

export function Sidebar({ user }: { user: User }) {
  return (
    <aside className="flex w-full flex-col border-b border-slate-200 bg-slate-900 text-slate-100 md:min-h-screen md:w-60 md:border-b-0 md:border-r print:hidden">
      <div className="px-5 py-5">
        <p className="text-lg font-bold tracking-wide">SILK</p>
        <p className="text-xs text-slate-400">ILK Ingeniería · Activos</p>
      </div>
      <nav className="flex flex-wrap gap-1 px-3 md:flex-col">
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="rounded-md px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            {item.label}
          </Link>
        ))}
        {canManageCatalog(user.role) && (
          <>
            <Link
              href="/proyectos"
              className="rounded-md px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              Proyectos
            </Link>
            <Link
              href="/tipos-movimiento"
              className="rounded-md px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              Tipos de movimiento
            </Link>
            <Link
              href="/usuarios"
              className="rounded-md px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              Usuarios
            </Link>
            <Link
              href="/auditoria"
              className="rounded-md px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              Auditoría
            </Link>
          </>
        )}
      </nav>
      <div className="mt-auto hidden border-t border-slate-800 px-5 py-4 md:block">
        <p className="truncate text-sm font-medium">{user.name}</p>
        <p className="text-xs text-slate-400">{ROLE_LABEL[user.role]}</p>
        <form action={logoutAction}>
          <button className="mt-3 text-xs text-slate-400 underline hover:text-white">
            Cerrar sesión
          </button>
        </form>
      </div>
    </aside>
  );
}
