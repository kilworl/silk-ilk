import { canConfigureAlerts } from '@/domain/catalog';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getAlertsDashboard } from '@/application/use-cases/get-alerts-dashboard';
import { ALERT_LABEL, ALERT_TONE } from '@/domain/alert';
import { ASSET_STATUSES, ASSET_STATUS_LABEL } from '@/domain/asset';
import { getContainer, withSessionGuard } from '@/infrastructure/container';
import { AlertsGuideAndConfig } from '@/presentation/components/alerts-guide-and-config';
import { Badge } from '@/presentation/components/badge';
import { PageHeader } from '@/presentation/components/page-header';

export const metadata: Metadata = { title: 'Alertas' };

export default async function AlertsPage() {
  const container = await getContainer();
  const dashboard = await withSessionGuard(() => getAlertsDashboard(container));
  const canConfigure = canConfigureAlerts(container.session.user);

  return (
    <>
      <PageHeader
        title="Alertas y reportes"
        description={`Revisa los equipos con devoluciones vencidas, mucho tiempo en obra o en taller (${dashboard.totalAssets} equipos en total).`}
      />
      <AlertsGuideAndConfig
        thresholds={dashboard.thresholds}
        defaults={dashboard.defaults}
        canConfigure={canConfigure}
        defaultExpanded={dashboard.rows.length === 0}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {ASSET_STATUSES.map((status) => (
          <Link
            key={status}
            href={`/inventario?status=${status}`}
            className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition hover:border-blue-300"
          >
            <p className="text-xs uppercase tracking-wide text-slate-500">
              {ASSET_STATUS_LABEL[status]}
            </p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">
              {dashboard.summary[status]}
            </p>
          </Link>
        ))}
      </div>

      {/* Vista móvil en tarjetas */}
      <div className="space-y-3 md:hidden">
        {dashboard.rows.length === 0 && (
          <div className="rounded-2xl border border-slate-100 bg-white p-6 text-center text-sm text-slate-500 shadow-sm">
            Todo al día: no hay alertas pendientes en este momento.
          </div>
        )}
        {dashboard.rows.map((row) => (
          <article
            key={`${row.type}-${row.assetId}`}
            className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge tone={ALERT_TONE[row.type]}>{ALERT_LABEL[row.type]}</Badge>
              <span className="text-xs font-semibold text-slate-700">
                {row.days} {row.days === 1 ? 'día' : 'días'}
              </span>
            </div>
            <div className="mt-2">
              <Link
                href={`/activos/${row.assetId}`}
                className="text-sm font-semibold text-blue-700 hover:underline"
              >
                {row.assetName}
              </Link>
              <p className="text-xs text-slate-500">Código: {row.assetCode}</p>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-2.5 text-xs">
              <div>
                <dt className="text-slate-400">Proyecto</dt>
                <dd className="font-medium text-slate-700">{row.projectName ?? 'Sin proyecto'}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Responsable</dt>
                <dd className="font-medium text-slate-700">
                  {row.responsibleName ?? 'Sin asignar'}
                </dd>
              </div>
            </dl>
          </article>
        ))}
      </div>

      {/* Vista escritorio en tabla */}
      <div className="hidden overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-sm md:block">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Alerta</th>
              <th className="px-4 py-3">Equipo</th>
              <th className="px-4 py-3">Proyecto</th>
              <th className="px-4 py-3">Responsable</th>
              <th className="px-4 py-3 text-right">Tiempo transcurrido</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {dashboard.rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Todo al día: no hay alertas pendientes en este momento.
                </td>
              </tr>
            )}
            {dashboard.rows.map((row) => (
              <tr key={`${row.type}-${row.assetId}`} className="hover:bg-slate-50/60">
                <td className="px-4 py-3">
                  <Badge tone={ALERT_TONE[row.type]}>{ALERT_LABEL[row.type]}</Badge>
                </td>
                <td className="px-4 py-3">
                  <Link
                    href={`/activos/${row.assetId}`}
                    className="font-medium text-blue-700 hover:underline"
                  >
                    {row.assetName}
                  </Link>
                  <p className="text-xs text-slate-500">{row.assetCode}</p>
                </td>
                <td className="px-4 py-3 text-slate-700">{row.projectName ?? 'Sin proyecto'}</td>
                <td className="px-4 py-3 text-slate-700">{row.responsibleName ?? 'Sin asignar'}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-slate-800">
                  {row.days} {row.days === 1 ? 'día' : 'días'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
