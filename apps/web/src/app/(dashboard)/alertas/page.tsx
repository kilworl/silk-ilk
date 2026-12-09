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
  const role = container.session.user.role;
  const canConfigure = role === 'admin' || role === 'bodega';

  return (
    <>
      <PageHeader
        title="Alertas y reportes"
        description={`${dashboard.totalAssets} activos en total`}
      />
      <AlertsGuideAndConfig
        thresholds={dashboard.thresholds}
        defaults={dashboard.defaults}
        canConfigure={canConfigure}
        defaultExpanded={dashboard.rows.length === 0}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {ASSET_STATUSES.map((status) => (
          <Link
            key={status}
            href={`/inventario?status=${status}`}
            className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm hover:border-blue-300"
          >
            <p className="text-xs uppercase tracking-wide text-slate-500">
              {ASSET_STATUS_LABEL[status]}
            </p>
            <p className="mt-1 text-2xl font-semibold">{dashboard.summary[status]}</p>
          </Link>
        ))}
      </div>
      <div className="overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Alerta</th>
              <th className="px-4 py-3">Activo</th>
              <th className="px-4 py-3">Proyecto</th>
              <th className="px-4 py-3">Responsable</th>
              <th className="px-4 py-3 text-right">Días</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {dashboard.rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Sin alertas activas.
                </td>
              </tr>
            )}
            {dashboard.rows.map((row) => (
              <tr key={`${row.type}-${row.assetId}`}>
                <td className="px-4 py-3">
                  <Badge tone={ALERT_TONE[row.type]}>{ALERT_LABEL[row.type]}</Badge>
                </td>
                <td className="px-4 py-3">
                  <Link
                    href={`/activos/${row.assetId}`}
                    className="font-mono text-xs font-semibold text-blue-700 hover:underline"
                  >
                    {row.assetCode}
                  </Link>
                  <p className="text-slate-700">{row.assetName}</p>
                </td>
                <td className="px-4 py-3 text-slate-700">{row.projectName ?? '—'}</td>
                <td className="px-4 py-3 text-slate-700">{row.responsibleName ?? '—'}</td>
                <td className="px-4 py-3 text-right font-semibold">{row.days}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
