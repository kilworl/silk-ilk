import { ArrowLeft, Printer } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getAssetDetail } from '@/application/use-cases/get-asset-detail';
import { ASSET_TYPE_LABEL } from '@/domain/asset';
import { canExport, canRegisterMovements } from '@/domain/catalog';
import { AppError } from '@/domain/errors';
import { movementCategory } from '@/domain/movement';
import { getContainer, withSessionGuard } from '@/infrastructure/container';
import { Asset360Inspector } from '@/presentation/components/asset-360-inspector';
import { Asset3dViewer } from '@/presentation/components/asset-3d-viewer';
import { ExportLinks } from '@/presentation/components/export-links';
import { formatDateTime } from '@/presentation/components/format';
import { MovementChip } from '@/presentation/components/movement-chip';
import { MovementTimeline } from '@/presentation/components/movement-timeline';
import { PageHeader } from '@/presentation/components/page-header';
import { RegisterMovementForm } from '@/presentation/components/register-movement-form';
import { StatusBadge } from '@/presentation/components/status-badge';
import { Card } from '@/presentation/components/ui/card';
import { ui } from '@/presentation/theme/tokens';

export const metadata: Metadata = { title: 'Detalle de activo' };

export default async function AssetPage({ params, searchParams }: PageProps<'/activos/[id]'>) {
  const [{ id }, { nuevo }] = await Promise.all([params, searchParams]);
  const container = await getContainer();
  const [detail, projects, users, inspection360, model3d] = await withSessionGuard(() =>
    Promise.all([
      getAssetDetail(container, id),
      container.catalog.projects(),
      container.catalog.users(),
      container.assets.getInspection360(id).catch(() => null),
      container.assets.getModel3d ? container.assets.getModel3d(id).catch(() => null) : null,
    ]),
  ).catch((error) => {
    if (error instanceof AppError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  });
  const { asset } = detail;

  const facts: [string, string][] = [
    ['Tipo', ASSET_TYPE_LABEL[asset.type]],
    ['Marca', asset.brand ?? '—'],
    ['Serial / modelo', asset.serial ?? '—'],
    ['Proyecto', detail.projectName ?? '—'],
    ['Responsable', detail.responsibleName ?? '—'],
    ['Ubicación', asset.location ?? '—'],
    ['Devolución pactada', formatDateTime(asset.expectedReturnAt)],
    ['Registrado', formatDateTime(asset.createdAt)],
  ];

  return (
    <>
      <Link
        href="/inventario"
        className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900 print:hidden"
      >
        <ArrowLeft className="h-4 w-4" /> Inventario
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
        <p className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
          Activo registrado. Imprime su etiqueta QR y pégala en un lugar visible.
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Especificaciones">
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <StatusBadge status={asset.status} />
            {detail.allowedMovements.map((m) => (
              <MovementChip key={m.code} category={movementCategory(m.code)} label={m.name} />
            ))}
          </div>
          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            {facts.map(([label, value]) => (
              <div key={label} className="rounded-xl bg-slate-50/70 p-3">
                <dt className="text-xs uppercase tracking-wide text-slate-500">{label}</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{value}</dd>
              </div>
            ))}
          </dl>
          {detail.allowedMovements.length > 0 && (
            <p className="mt-3 text-xs text-slate-400">
              Los chips de color son los movimientos posibles desde el estado actual.
            </p>
          )}
        </Card>
        <Card className="flex flex-col items-center" bodyClassName="flex flex-col items-center p-6">
          <div className="qr-fit h-44 w-44" dangerouslySetInnerHTML={{ __html: detail.qrSvg }} />
          <p className="mt-2 font-mono text-lg font-bold tracking-wider">{asset.code}</p>
          <Link href={`/etiquetas?ids=${asset.id}`} className={`${ui.secondary} mt-4 print:hidden`}>
            <Printer className="h-4 w-4" aria-hidden /> Imprimir etiqueta
          </Link>
        </Card>
      </div>
      <Asset3dViewer
        assetId={asset.id}
        assetName={asset.name}
        assetType={asset.type}
        canEdit={canRegisterMovements(container.session.user.role)}
        initialModel={model3d}
      />
      <Asset360Inspector
        assetId={asset.id}
        assetName={asset.name}
        currentUserName={container.session.user.name}
        canEdit={canRegisterMovements(container.session.user.role)}
        initialInspection={inspection360}
      />
      {canRegisterMovements(container.session.user.role) && (
        <RegisterMovementForm
          assetId={asset.id}
          allowed={detail.allowedMovements}
          projects={projects}
          users={users}
        />
      )}
      <Card className="mt-6" title="Historial de movimientos">
        <MovementTimeline entries={detail.timeline} />
      </Card>
    </>
  );
}
