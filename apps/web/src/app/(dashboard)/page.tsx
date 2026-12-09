import { Activity, Boxes, CircleCheck, HardHat } from 'lucide-react';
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
import { KpiCard } from '@/presentation/components/ui/kpi-card';
import { ProgressBar } from '@/presentation/components/ui/progress-bar';
import { ALERT_ACCENT, CATEGORY_STYLE } from '@/presentation/theme/tokens';

export const metadata: Metadata = { title: 'Dashboard general' };

/** Familias que el tablero siempre muestra (aunque hoy estén en cero). */
const HEADLINE: MovementCategory[] = ['salida', 'devolucion', 'traslado', 'mantenimiento'];
const ALERT_ORDER: AlertType[] = ['sin_devolver', 'uso_prolongado', 'mantenimiento_prolongado'];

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

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Dashboard general</h1>
        <p className="mt-1 text-sm text-slate-500">
          Resumen del inventario y la operación de hoy (hora de Colombia).
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Total activos" value={report.totalAssets} icon={Boxes} />
        <KpiCard
          label="Movimientos hoy"
          value={report.movementsToday}
          icon={Activity}
          accent="bg-violet-50 text-violet-600"
        />
        <KpiCard
          label="En obra"
          value={assetsInField(report.statusSummary)}
          hint="En uso o prestados"
          icon={HardHat}
          accent="bg-amber-50 text-amber-600"
        />
        <KpiCard
          label="Disponibles"
          value={report.statusSummary.disponible ?? 0}
          hint="Listos en bodega"
          icon={CircleCheck}
          accent="bg-emerald-50 text-emerald-600"
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card
          title="Movimientos hoy"
          action={
            <Link href="/movimientos" className="text-sm font-medium text-blue-600 hover:underline">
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

        <Card title="Movimientos mensuales" className="xl:col-span-2">
          <MonthlyChart
            data={report.monthly.map((m) => ({ label: monthLabel(m.month), total: m.total }))}
          />
        </Card>

        <Card title="Activos por proyecto" className={view.alerts ? '' : 'xl:col-span-3'}>
          {report.projects.length === 0 ? (
            <p className="text-sm text-slate-500">No hay proyectos activos.</p>
          ) : (
            <ul className="space-y-4">
              {report.projects.slice(0, 6).map((p) => (
                <li key={p.projectId}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate font-medium text-slate-700">
                      <span className="font-mono text-xs text-slate-400">{p.code}</span> {p.name}
                    </span>
                    <span className="shrink-0 text-slate-500">
                      {p.assets} {p.assets === 1 ? 'activo' : 'activos'}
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
            title="Alertas críticas"
            className="xl:col-span-2"
            action={
              <Link href="/alertas" className="text-sm font-medium text-blue-600 hover:underline">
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
                    className="flex items-center gap-3 py-2.5 text-sm"
                  >
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${ALERT_ACCENT[a.type]}`}
                      aria-hidden
                    />
                    <Link
                      href={`/activos/${a.assetId}`}
                      className="font-mono text-xs font-semibold text-blue-700 hover:underline"
                    >
                      {a.assetCode}
                    </Link>
                    <span className="flex-1 truncate text-slate-700">
                      {a.assetName}
                      {a.responsibleName ? ` · ${a.responsibleName}` : ''}
                    </span>
                    <span className="shrink-0 text-xs text-slate-500">
                      {ALERT_LABEL[a.type]} · {a.days} d
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-slate-500">Sin alertas activas. Todo en orden.</p>
            )}
          </Card>
        )}
      </div>
      <p className="mt-6 text-xs text-slate-400">
        Colores por tipo:{' '}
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
