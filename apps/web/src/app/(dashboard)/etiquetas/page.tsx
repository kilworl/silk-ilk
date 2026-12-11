import { Search } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { buildQrLabels } from '@/application/use-cases/build-qr-labels';
import { isAssetStatus, isAssetType, type Asset } from '@/domain/asset';
import { getContainer, withSessionGuard } from '@/infrastructure/container';
import { PageHeader } from '@/presentation/components/page-header';
import { PrintButton } from '@/presentation/components/print-button';
import { QrLabel } from '@/presentation/components/qr-label';
import { ui } from '@/presentation/theme/tokens';

export const metadata: Metadata = { title: 'Etiquetas QR' };

export default async function LabelsPage({ searchParams }: PageProps<'/etiquetas'>) {
  const params = await searchParams;
  const container = await getContainer();

  const labels = await withSessionGuard(async () => {
    let assets: Asset[];
    if (typeof params.ids === 'string' && params.ids) {
      const ids = params.ids.split(',').slice(0, 100);
      assets = await Promise.all(ids.map(async (id) => (await container.assets.get(id)).asset));
    } else {
      assets = (
        await container.assets.list({
          limit: 100,
          status: isAssetStatus(params.status) ? params.status : undefined,
          type: isAssetType(params.type) ? params.type : undefined,
        })
      ).items;
    }
    return buildQrLabels(container, assets);
  });

  return (
    <>
      <PageHeader
        title="Etiquetas QR"
        description="Selecciona las herramientas e imprime sus calcomanías QR en una hoja lista para pegar."
        actions={
          <>
            <Link href="/inventario" className={`${ui.secondary} min-h-11`}>
              <Search className="h-4 w-4" aria-hidden />
              Elegir desde inventario
            </Link>
            <div className="inline-flex min-h-11 items-center">
              <PrintButton label="Imprimir etiquetas" />
            </div>
          </>
        }
      />

      <p className="mb-4 text-xs font-medium text-slate-500 print:hidden">
        {labels.length}{' '}
        {labels.length === 1
          ? 'calcomanía lista para imprimir'
          : 'calcomanías listas para imprimir'}{' '}
        (máximo 100 por hoja).
      </p>

      {labels.length === 0 ? (
        <div className={`${ui.card} p-10 text-center print:hidden`}>
          <p className="text-sm text-slate-600">
            No hay herramientas seleccionadas para imprimir etiquetas.
          </p>
          <Link href="/inventario" className={`${ui.primary} mt-4 min-h-11`}>
            Ir al inventario
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3 print:gap-2">
          {labels.map((label) => (
            <QrLabel key={label.id} label={label} />
          ))}
        </div>
      )}
    </>
  );
}
