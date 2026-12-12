'use client';

import {
  Bell,
  Boxes,
  FolderKanban,
  HardHat,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  QrCode,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Drawer } from 'vaul';
import { canViewAudit } from '@/domain/audit';
import {
  type Access,
  canManageMovementTypes,
  canManageProjects,
  canManageUsers,
  canViewAlerts,
  canViewOperations,
} from '@/domain/catalog';
import { logoutAction } from '../actions/auth-actions';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  visible: (who: Access) => boolean;
  primaryMobile?: boolean;
}

const all = () => true;

const NAV: NavItem[] = [
  { href: '/', label: 'Inicio', icon: LayoutDashboard, visible: all, primaryMobile: true },
  { href: '/operaciones', label: 'Operaciones', icon: HardHat, visible: canViewOperations },
  { href: '/inventario', label: 'Inventario', icon: Boxes, visible: all, primaryMobile: true },
  { href: '/movimientos', label: 'Historial', icon: History, visible: all, primaryMobile: true },
  { href: '/alertas', label: 'Alertas', icon: Bell, visible: canViewAlerts, primaryMobile: true },
  { href: '/etiquetas', label: 'Etiquetas', icon: QrCode, visible: all },
  { href: '/proyectos', label: 'Proyectos', icon: FolderKanban, visible: canManageProjects },
  { href: '/tipos-movimiento', label: 'Tipos', icon: ListChecks, visible: canManageMovementTypes },
  { href: '/usuarios', label: 'Usuarios y permisos', icon: Users, visible: canManageUsers },
  { href: '/auditoria', label: 'Auditoría', icon: ShieldCheck, visible: canViewAudit },
];

const isActive = (pathname: string, href: string) =>
  href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

export function Sidebar({ access }: { access: Access }) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const visibleItems = NAV.filter((item) => item.visible(access));
  const primaryMobile = visibleItems.filter((item) => item.primaryMobile);
  const secondaryMobile = visibleItems.filter((item) => !item.primaryMobile);
  const isSecondaryActive = secondaryMobile.some((item) => isActive(pathname, item.href));

  return (
    <>
      {/* Desktop rail sidebar con píldora animada por Motion layoutId */}
      <aside className="sticky top-0 z-20 hidden h-screen w-24 shrink-0 flex-col items-center border-r border-slate-200/70 bg-white/90 px-3 py-5 backdrop-blur-xl md:flex print:hidden">
        <Link
          href="/"
          className="mb-6 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 text-lg font-extrabold text-white shadow-md shadow-blue-600/30 transition-transform active:scale-95"
          aria-label="SILK inicio"
        >
          S
        </Link>
        <nav className="flex flex-col gap-1.5">
          {visibleItems.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`relative flex min-w-16 flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] font-medium transition-colors ${
                  active ? 'text-blue-700' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="desktopActiveNav"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 -z-10 rounded-xl bg-blue-50 ring-1 ring-blue-600/15"
                  />
                )}
                <Icon className="h-5 w-5" aria-hidden />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
        <form action={logoutAction} className="mt-auto">
          <button
            className="flex min-w-16 flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] font-medium text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600 active:scale-95"
            aria-label="Cerrar sesión"
          >
            <LogOut className="h-5 w-5" aria-hidden />
            Salir
          </button>
        </form>
      </aside>

      {/* Mobile native-style bottom Tab Bar + Vaul Bottom Sheet para "Más" */}
      <nav
        aria-label="Navegación principal móvil"
        className="pb-safe fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-slate-200/80 bg-white/90 px-2 pt-1.5 shadow-[0_-4px_24px_rgba(15,23,42,0.06)] backdrop-blur-xl md:hidden print:hidden"
      >
        {primaryMobile.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[10.5px] font-semibold transition-colors active:scale-95 ${
                active ? 'text-blue-600' : 'text-slate-500'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobileActiveTab"
                  transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                  className="absolute inset-x-2 inset-y-0.5 -z-10 rounded-2xl bg-blue-50"
                />
              )}
              <Icon className="h-5 w-5" strokeWidth={active ? 2.25 : 1.85} aria-hidden />
              <span>{label}</span>
            </Link>
          );
        })}

        <Drawer.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
          <Drawer.Trigger asChild>
            <button
              type="button"
              className={`relative flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[10.5px] font-semibold transition-colors active:scale-95 ${
                isSecondaryActive || drawerOpen ? 'text-blue-600' : 'text-slate-500'
              }`}
            >
              {isSecondaryActive && (
                <motion.span
                  layoutId="mobileActiveTab"
                  transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                  className="absolute inset-x-2 inset-y-0.5 -z-10 rounded-2xl bg-blue-50"
                />
              )}
              <Menu className="h-5 w-5" aria-hidden />
              <span>Más</span>
            </button>
          </Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Overlay className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[2px]" />
            <Drawer.Content className="pb-safe fixed inset-x-0 bottom-0 z-50 flex flex-col rounded-t-3xl bg-white px-5 pt-3 shadow-2xl outline-none">
              <div className="mx-auto mb-4 h-1.5 w-12 shrink-0 rounded-full bg-slate-200" />
              <Drawer.Title className="mb-3 text-base font-semibold text-slate-900">
                Más opciones
              </Drawer.Title>
              <div className="grid grid-cols-3 gap-2.5 pb-4">
                {secondaryMobile.map(({ href, label, icon: Icon }) => {
                  const active = isActive(pathname, href);
                  return (
                    <Link
                      key={href}
                      href={href}
                      onClick={() => setDrawerOpen(false)}
                      className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3.5 text-xs font-medium transition active:scale-95 ${
                        active
                          ? 'border-blue-200 bg-blue-50 text-blue-700'
                          : 'border-slate-100 bg-slate-50/70 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="h-5 w-5" aria-hidden />
                      <span>{label}</span>
                    </Link>
                  );
                })}
              </div>
              <form action={logoutAction} className="border-t border-slate-100 pt-3 pb-2">
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600 transition active:scale-[0.98]"
                >
                  <LogOut className="h-4 w-4" aria-hidden />
                  Cerrar sesión
                </button>
              </form>
            </Drawer.Content>
          </Drawer.Portal>
        </Drawer.Root>
      </nav>
    </>
  );
}
