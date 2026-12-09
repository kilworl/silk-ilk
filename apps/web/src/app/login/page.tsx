import { Building2, HardHat, Shield, Warehouse } from 'lucide-react';
import type { Metadata } from 'next';
import { ROLE_DESCRIPTION, ROLE_LABEL, ROLES, type Role } from '@/domain/catalog';
import { LoginForm } from '@/presentation/components/login-form';
import { ROLE_SOFT } from '@/presentation/theme/tokens';

export const metadata: Metadata = { title: 'Ingresar' };

const ICON = {
  admin: Shield,
  bodega: Warehouse,
  campo: HardHat,
  cliente: Building2,
} satisfies Record<Role, unknown>;

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const { expired } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-2xl shadow-slate-900/10 md:grid-cols-2">
        <div className="p-8 md:p-10">
          <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-3xl font-bold text-white shadow-lg shadow-blue-600/30">
            S
          </div>
          <h1 className="text-2xl font-semibold text-slate-900">SILK: Gestión de Activos</h1>
          <p className="mb-6 mt-1 text-sm text-slate-500">
            Control de herramientas, equipos y andamios · ILK Ingeniería
          </p>
          <LoginForm expired={expired === '1'} />
        </div>
        <div className="hidden bg-gradient-to-br from-blue-600 to-blue-800 p-10 text-white md:block">
          <p className="text-sm font-medium uppercase tracking-wider text-blue-100">
            Accesos por rol
          </p>
          <ul className="mt-5 space-y-3">
            {ROLES.map((role) => {
              const Icon = ICON[role];
              return (
                <li key={role} className="flex gap-3 rounded-2xl bg-white/10 p-3 backdrop-blur">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${ROLE_SOFT[role]}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <p className="font-semibold">{ROLE_LABEL[role]}</p>
                    <p className="text-xs text-blue-100">{ROLE_DESCRIPTION[role]}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-6 text-xs text-blue-200">
            El rol lo define tu cuenta: ingresa con tu correo y contraseña.
          </p>
        </div>
      </div>
    </main>
  );
}
