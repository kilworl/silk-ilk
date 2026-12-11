import { FileSpreadsheet, Plus, Printer } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { PAGE_SIZE, getInventory } from '@/application/use-cases/get-inventory';
import { isAssetStatus, isAssetType } from '@/domain/asset';
import { canExport, canManageAssets } from '@/domain/catalog';
import { getContainer, withSessionGuard } from '@/infrastructure/container';
import { ExportLinks } from '@/presentation/components/export-links';
import { InventoryFilters } from '@/presentation/components/inventory-filters';
import { InventoryTable } from '@/presentation/components/inventory-table';
import { PageHeader } from '@/presentation/components/page-header';
import { Pagination } from '@/presentation/components/pagination';
import { ui } from '@/presentation/theme/tokens';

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
  const role = container.session.user.role;
  const inventory = await withSessionGuard(() =>
    getInventory(container, { ...filters, offset: (page - 1) * PAGE_SIZE }),
  );
  const pages = Math.max(Math.ceil(inventory.total / PAGE_SIZE), 1);
  const active = Object.entries(filters).filter(([, v]) => v) as [string, string][];
  const pageHref = (n: number) =>
    `/inventario?${new URLSearchParams([...active, ['page', String(n)]])}`;
  const idsOnPage = inventory.rows.map((r) => r.id).join(',');

  return (
    <>
      <PageHeader
        title="Inventario"
        description={`Busca cualquier herramienta, equipo o andamio por nombre, código o frente de obra · ${inventory.total.toLocaleString('es-CO')} registrados.`}
        actions={
          <>
            {canManageAssets(role) && (
              <Link href="/inventario/nuevo" className={`${ui.primary} min-h-11`}>
                <Plus className="h-4 w-4" aria-hidden /> Nueva herramienta
              </Link>
            )}
            {canManageAssets(role) && (
              <Link href="/inventario/importar" className={`${ui.secondary} min-h-11`}>
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" aria-hidden /> Subir desde
                Excel
              </Link>
            )}
            <Link
              href={idsOnPage ? `/etiquetas?ids=${idsOnPage}` : '/etiquetas'}
              className={`${ui.secondary} min-h-11`}
            >
              <Printer className="h-4 w-4" aria-hidden /> Imprimir etiquetas QR
            </Link>
            {canExport(role) && (
              <ExportLinks hrefBase={`/api/export/inventario?${new URLSearchParams(active)}`} />
            )}
          </>
        }
      />
      <InventoryFilters values={filters} projects={inventory.projects} />
      <InventoryTable rows={inventory.rows} />
      <Pagination
        page={page}
        pages={pages}
        total={inventory.total}
        noun="herramientas"
        href={pageHref}
      />
    </>
  );
}
