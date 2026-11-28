import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getAssetDetail } from '@/application/use-cases/get-asset-detail';
import { ASSET_TYPE_LABEL } from '@/domain/asset';
import { canExport, canRegisterMovements } from '@/domain/catalog';
import { AppError } from '@/domain/errors';
import { MOVEMENT_LABEL } from '@/domain/movement';
import { getContainer, withSessionGuard } from '@/infrastructure/container';
import { ExportLinks } from '@/presentation/components/export-links';
import { formatDateTime } from '@/presentation/components/format';
import { MovementTimeline } from '@/presentation/components/movement-timeline';
import { PageHeader } from '@/presentation/components/page-header';
import { RegisterMovementForm } from '@/presentation/components/register-movement-form';
import { StatusBadge } from '@/presentation/components/status-badge';

export const metadata: Metadata = { title: 'Ficha de activo' };

export default async function AssetPage({ params, searchParams }: PageProps<'/activos/[id]'>) {
  const [{ id }, { nuevo }] = await Promise.all([params, searchParams]);
  const container = await getContainer();
  const [detail, projects, users] = await withSessionGuard(() =>
    Promise.all([
      getAssetDetail(container, id),
      container.catalog.projects(),
      container.catalog.users(),
    ]),
  ).catch((error) => {
    if (error instanceof AppError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  });
  const { asset } = detail;

  const facts: [string, string][] = [
    ['Tipo', ASSET_TYPE_LABEL[asset.type]],
    ['Marca', asset.brand ?? '—'],
    ['Serial', asset.serial ?? '—'],
    ['Proyecto', detail.projectName ?? '—'],
    ['Responsable', detail.responsibleName ?? '—'],
    ['Ubicación', asset.location ?? '—'],
    ['Devolución pactada', formatDateTime(asset.expectedReturnAt)],
    ['Registrado', formatDateTime(asset.createdAt)],
  ];

  return (
    <>
      <Link href="/inventario" className="text-sm text-slate-500 hover:text-slate-900 print:hidden">
        ← Inventario
      </Link>
      <PageHeader
        title={asset.name}
        description={asset.code}
        actions={
          canExport(container.session.user.role) ? (
            <ExportLinks hrefBase={`/api/export/activos/${asset.id}`} />
          ) : undefined
        }
      />
      {nuevo === '1' && (
        <p className="mb-4 rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">
          Activo registrado. Imprime su etiqueta QR y pégala en un lugar visible.
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="mb-4 flex items-center gap-3">
            <StatusBadge status={asset.status} />
            {detail.allowedMovements.length > 0 && (
              <span className="text-xs text-slate-500">
                Movimientos posibles:{' '}
                {detail.allowedMovements.map((m) => MOVEMENT_LABEL[m]).join(', ')}
              </span>
            )}
          </div>
          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs uppercase tracking-wide text-slate-500">{label}</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="flex flex-col items-center rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <div className="h-44 w-44" dangerouslySetInnerHTML={{ __html: detail.qrSvg }} />
          <p className="mt-2 font-mono text-lg font-bold tracking-wider">{asset.code}</p>
          <Link
            href={`/etiquetas?ids=${asset.id}`}
            className="mt-4 rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50 print:hidden"
          >
            Imprimir etiqueta
          </Link>
        </section>
      </div>
      {canRegisterMovements(container.session.user.role) && (
        <RegisterMovementForm
          assetId={asset.id}
          allowed={detail.allowedMovements}
          projects={projects}
          users={users}
        />
      )}
      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold">Trazabilidad</h2>
        <MovementTimeline entries={detail.timeline} />
      </section>
    </>
  );
}
