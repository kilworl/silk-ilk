import {
  Activity,
  ArrowLeftRight,
  Boxes,
  ChevronRight,
  CircleCheck,
  HardHat,
  MapPin,
  QrCode,
  Search,
  type LucideIcon,
} from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getDashboard } from '@/application/use-cases/get-dashboard';
import { ALERT_LABEL, type AlertType } from '@/domain/alert';
import { assetsInField, monthLabel, shareOf } from '@/domain/dashboard';
import { MOVEMENT_CATEGORY_LABEL, type MovementCategory } from '@/domain/movement';
import { getContainer, withSessionGuard } from '@/infrastructure/container';
import { MonthlyChart } from '@/presentation/components/monthly-chart';
import { MovementIcon } from '@/presentation/components/movement-chip';
import { Card } from '@/presentation/components/ui/card';
import { ProgressBar } from '@/presentation/components/ui/progress-bar';
import { ALERT_ACCENT, CATEGORY_STYLE, ui } from '@/presentation/theme/tokens';

export const metadata: Metadata = { title: 'Inicio' };

/** Familias que el tablero siempre muestra (aunque hoy estén en cero). */
const HEADLINE: MovementCategory[] = ['salida', 'devolucion', 'traslado', 'mantenimiento'];
const ALERT_ORDER: AlertType[] = ['sin_devolver', 'uso_prolongado', 'mantenimiento_prolongado'];

interface QuickAction {
  title: string;
  description: string;
  href: string;
  icon: LucideIcon;
  accent: string;
}

const QUICK_ACTIONS: QuickAction[] = [
  {
    title: 'Ver Mapa y Despachos',
    description: 'Ubica cada frente de obra y sus entregas',
    href: '/operaciones',
    icon: MapPin,
    accent: 'bg-blue-50 text-blue-600 ring-blue-600/15',
  },
  {
    title: 'Buscar Herramienta',
    description: 'Consulta equipos, andamios y su estado',
    href: '/inventario',
    icon: Search,
    accent: 'bg-emerald-50 text-emerald-600 ring-emerald-600/15',
  },
  {
    title: 'Registrar Movimiento',
    description: 'Anota salidas, devoluciones o traslados',
    href: '/movimientos',
    icon: ArrowLeftRight,
    accent: 'bg-violet-50 text-violet-600 ring-violet-600/15',
  },
  {
    title: 'Imprimir Etiquetas QR',
    description: 'Saca calcomanías listas para pegar',
    href: '/etiquetas',
    icon: QrCode,
    accent: 'bg-amber-50 text-amber-700 ring-amber-600/15',
  },
];

export default async function DashboardPage() {
  const container = await getContainer();
  const view = await withSessionGuard(() => getDashboard(container, container.session.user.role));
  const { report } = view;

  const byCategory = new Map<MovementCategory, number>();
  for (const t of view.today)
    byCategory.set(t.category, (byCategory.get(t.category) ?? 0) + t.total);
  const todayRows = [
    ...HEADLINE.map((category) => ({ category, total: byCategory.get(category) ?? 0 })),
    ...[...byCategory]
      .filter(([category]) => !HEADLINE.includes(category))
      .map(([category, total]) => ({ category, total })),
  ];
  const maxProject = Math.max(...report.projects.map((p) => p.assets), 0);

  const kpis = [
    {
      label: 'Total de herramientas',
      value: report.totalAssets,
      hint: 'Registradas en el sistema',
      icon: Boxes,
      accent: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Movimientos de hoy',
      value: report.movementsToday,
      hint: 'Entradas y salidas del día',
      icon: Activity,
      accent: 'bg-violet-50 text-violet-600',
    },
    {
      label: 'En obra',
      value: assetsInField(report.statusSummary),
      hint: 'En uso o prestadas en campo',
      icon: HardHat,
      accent: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Disponibles',
      value: report.statusSummary.disponible ?? 0,
      hint: 'Listas para despachar en bodega',
      icon: CircleCheck,
      accent: 'bg-emerald-50 text-emerald-600',
    },
  ];

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Inicio</h1>
        <p className="mt-1 text-sm text-slate-500">
          Resumen de tus herramientas, equipos y movimientos de hoy (hora de Colombia).
        </p>
      </div>

      {/* Accesos rápidos principales */}
      <section aria-labelledby="quick-actions-heading" className="mb-6">
        <h2 id="quick-actions-heading" className="mb-3 text-base font-semibold text-slate-800">
          ¿Qué quieres hacer hoy?
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_ACTIONS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`${ui.card} group flex min-h-[84px] items-center gap-3.5 p-4 transition hover:border-blue-200 hover:bg-blue-50/30 active:scale-[0.99]`}
              >
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ring-1 ring-inset ${item.accent}`}
                >
                  <Icon className="h-6 w-6" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 group-hover:text-blue-700">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">{item.description}</p>
                </div>
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-blue-500"
                  aria-hidden
                />
              </Link>
            );
          })}
        </div>
      </section>

      {/* Indicadores principales */}
      <section aria-label="Resumen general">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className={`${ui.card} flex items-center gap-4 p-5`}>
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${item.accent}`}
                >
                  <Icon className="h-6 w-6" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-500">{item.label}</p>
                  <p className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
                    {item.value.toLocaleString('es-CO')}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-400">{item.hint}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card
          title="Movimientos de hoy"
          action={
            <Link
              href="/movimientos"
              className="inline-flex min-h-11 items-center text-sm font-medium text-blue-600 hover:underline"
            >
              Ver historial
            </Link>
          }
        >
          <ul className="divide-y divide-slate-100">
            {todayRows.map(({ category, total }) => (
              <li key={category} className="flex items-center gap-3 py-3">
                <MovementIcon category={category} />
                <span className="flex-1 text-sm font-medium text-slate-700">
                  {MOVEMENT_CATEGORY_LABEL[category]}
                </span>
                <span className="text-lg font-semibold text-slate-900">{total}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Movimientos por mes" className="xl:col-span-2">
          <MonthlyChart
            data={report.monthly.map((m) => ({ label: monthLabel(m.month), total: m.total }))}
          />
        </Card>

        <Card
          title="Herramientas por frente de obra"
          className={view.alerts ? '' : 'xl:col-span-3'}
        >
          {report.projects.length === 0 ? (
            <p className="text-sm text-slate-500">No hay frentes de obra activos.</p>
          ) : (
            <ul className="space-y-4">
              {report.projects.slice(0, 6).map((p) => (
                <li key={p.projectId}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate font-medium text-slate-700">
                      <span className="font-mono text-xs text-slate-400">{p.code}</span> {p.name}
                    </span>
                    <span className="shrink-0 text-slate-500">
                      {p.assets} {p.assets === 1 ? 'equipo' : 'equipos'}
                    </span>
                  </div>
                  <ProgressBar value={shareOf(p.assets, maxProject)} label={p.name} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        {view.alerts && (
          <Card
            title="Alertas por revisar"
            className="xl:col-span-2"
            action={
              <Link
                href="/alertas"
                className="inline-flex min-h-11 items-center text-sm font-medium text-blue-600 hover:underline"
              >
                Ver todas ({view.alerts.total})
              </Link>
            }
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {ALERT_ORDER.map((type) => (
                <div
                  key={type}
                  className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3"
                >
                  <span className={`h-10 w-1.5 rounded-full ${ALERT_ACCENT[type]}`} aria-hidden />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-slate-700">{ALERT_LABEL[type]}</p>
                  </div>
                  <span
                    className={`flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-sm font-semibold text-white ${ALERT_ACCENT[type]}`}
                  >
                    {view.alerts?.byType[type] ?? 0}
                  </span>
                </div>
              ))}
            </div>
            {view.alerts.top.length > 0 ? (
              <ul className="mt-4 divide-y divide-slate-100">
                {view.alerts.top.map((a) => (
                  <li
                    key={`${a.type}-${a.assetId}`}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 text-sm sm:flex-nowrap"
                  >
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${ALERT_ACCENT[a.type]}`}
                      aria-hidden
                    />
                    <Link
                      href={`/activos/${a.assetId}`}
                      className="inline-flex min-h-9 items-center font-mono text-xs font-semibold text-blue-700 hover:underline"
                    >
                      {a.assetCode}
                    </Link>
                    <span className="min-w-0 flex-1 truncate text-slate-700">
                      {a.assetName}
                      {a.responsibleName ? ` · ${a.responsibleName}` : ''}
                    </span>
                    <span className="shrink-0 text-xs text-slate-500">
                      {ALERT_LABEL[a.type]} · {a.days} {a.days === 1 ? 'día' : 'días'}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-slate-500">
                Sin alertas pendientes. Todo está al día.
              </p>
            )}
          </Card>
        )}
      </div>
      <p className="mt-6 text-xs text-slate-400">
        Colores por tipo de movimiento:{' '}
        {HEADLINE.map((c) => (
          <span key={c} className="mr-3 inline-flex items-center gap-1">
            <span className={`h-2 w-2 rounded-full ${CATEGORY_STYLE[c].solid}`} />
            {MOVEMENT_CATEGORY_LABEL[c]}
          </span>
        ))}
      </p>
    </>
  );
}
