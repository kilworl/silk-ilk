'use client';

import {
  Bell,
  Boxes,
  FolderKanban,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  QrCode,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { canViewAudit } from '@/domain/audit';
import { canManageCatalog, type Role } from '@/domain/catalog';
import { logoutAction } from '../actions/auth-actions';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  visible: (role: Role) => boolean;
}

const all = () => true;

/** Mismas reglas de visibilidad que antes del rediseño; solo cambia la presentación. */
const NAV: NavItem[] = [
  { href: '/', label: 'Inicio', icon: LayoutDashboard, visible: all },
  { href: '/inventario', label: 'Inventario', icon: Boxes, visible: all },
  { href: '/movimientos', label: 'Historial', icon: History, visible: all },
  { href: '/alertas', label: 'Alertas', icon: Bell, visible: all },
  { href: '/etiquetas', label: 'Etiquetas', icon: QrCode, visible: all },
  { href: '/proyectos', label: 'Proyectos', icon: FolderKanban, visible: canManageCatalog },
  { href: '/tipos-movimiento', label: 'Tipos', icon: ListChecks, visible: canManageCatalog },
  { href: '/usuarios', label: 'Roles', icon: Users, visible: canManageCatalog },
  { href: '/auditoria', label: 'Auditoría', icon: ShieldCheck, visible: canViewAudit },
];

const isActive = (pathname: string, href: string) =>
  href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

export function Sidebar({ role }: { role: Role }) {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 z-20 flex w-full shrink-0 flex-row items-center gap-1 overflow-x-auto border-b border-slate-100 bg-white px-2 py-2 md:h-screen md:w-24 md:flex-col md:overflow-visible md:border-b-0 md:border-r md:px-3 md:py-5 print:hidden">
      <Link
        href="/"
        className="mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-lg font-bold text-white shadow-md shadow-blue-600/30 md:mb-6 md:mr-0"
        aria-label="SILK inicio"
      >
        S
      </Link>
      <nav className="flex flex-row gap-1 md:flex-col md:gap-1.5">
        {NAV.filter((item) => item.visible(role)).map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`flex min-w-16 flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] font-medium transition ${
                active
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>
      <form action={logoutAction} className="ml-auto md:ml-0 md:mt-auto">
        <button
          className="flex min-w-16 flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-600"
          aria-label="Cerrar sesión"
        >
          <LogOut className="h-5 w-5" aria-hidden />
          Salir
        </button>
      </form>
    </aside>
  );
}
