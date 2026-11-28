import type { Metadata } from 'next';
import Link from 'next/link';
import { PAGE_SIZE, getInventory } from '@/application/use-cases/get-inventory';
import { isAssetStatus, isAssetType } from '@/domain/asset';
import { canExport, canManageAssets } from '@/domain/catalog';
import { getContainer, withSessionGuard } from '@/infrastructure/container';
import { InventoryFilters } from '@/presentation/components/inventory-filters';
import { InventoryTable } from '@/presentation/components/inventory-table';
import { ExportLinks } from '@/presentation/components/export-links';
import { PageHeader } from '@/presentation/components/page-header';

export const metadata: Metadata = { title: 'Inventario' };

const str = (v: string | string[] | undefined) => (typeof v === 'string' && v ? v : undefined);

export default async function InventoryPage({ searchParams }: PageProps<'/inventario'>) {
  const params = await searchParams;
  const filters = {
    q: str(params.q),
    status: isAssetStatus(params.status) ? params.status : undefined,
    type: isAssetType(params.type) ? params.type : undefined,
    projectId: str(params.projectId),
  };
  const page = Math.max(Number(str(params.page) ?? 1) || 1, 1);

  const container = await getContainer();
  const inventory = await withSessionGuard(() =>
    getInventory(container, { ...filters, offset: (page - 1) * PAGE_SIZE }),
  );
  const pages = Math.max(Math.ceil(inventory.total / PAGE_SIZE), 1);
  const pageHref = (n: number) =>
    `/inventario?${new URLSearchParams({ ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v) as [string, string][]), page: String(n) })}`;

  return (
    <>
      <PageHeader
        title="Inventario"
        description={`${inventory.total} activos registrados`}
        actions={
          <>
            {canExport(container.session.user.role) && (
              <ExportLinks
                hrefBase={`/api/export/inventario?${new URLSearchParams({ ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v) as [string, string][]) })}`}
              />
            )}
            {canManageAssets(container.session.user.role) && (
              <Link
                href="/inventario/importar"
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-white"
              >
                Carga masiva
              </Link>
            )}
            {canManageAssets(container.session.user.role) && (
              <Link
                href="/inventario/nuevo"
                className="rounded-md bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500"
              >
                + Nuevo activo
              </Link>
            )}
          </>
        }
      />
      <InventoryFilters values={filters} projects={inventory.projects} />
      <InventoryTable rows={inventory.rows} />
      {pages > 1 && (
        <nav className="mt-4 flex items-center justify-between text-sm text-slate-600">
          <span>
            Página {page} de {pages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link className="rounded border px-3 py-1 hover:bg-white" href={pageHref(page - 1)}>
                Anterior
              </Link>
            )}
            {page < pages && (
              <Link className="rounded border px-3 py-1 hover:bg-white" href={pageHref(page + 1)}>
                Siguiente
              </Link>
            )}
          </div>
        </nav>
      )}
    </>
  );
}
