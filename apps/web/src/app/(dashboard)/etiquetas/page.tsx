import type { Metadata } from 'next';
import { buildQrLabels } from '@/application/use-cases/build-qr-labels';
import { isAssetStatus, isAssetType, type Asset } from '@/domain/asset';
import { getContainer, withSessionGuard } from '@/infrastructure/container';
import { PageHeader } from '@/presentation/components/page-header';
import { PrintButton } from '@/presentation/components/print-button';
import { QrLabel } from '@/presentation/components/qr-label';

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
        description={`${labels.length} etiquetas listas para imprimir en lote (máx. 100 por hoja).`}
        actions={<PrintButton label="Imprimir etiquetas" />}
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3 print:gap-2">
        {labels.map((label) => (
          <QrLabel key={label.id} label={label} />
        ))}
      </div>
    </>
  );
}
