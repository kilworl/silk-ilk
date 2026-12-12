import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { canImportAssets } from '@/domain/catalog';
import { getContainer } from '@/infrastructure/container';
import { ImportForm } from '@/presentation/components/import-form';
import { PageHeader } from '@/presentation/components/page-header';

export const metadata: Metadata = { title: 'Carga masiva' };

export default async function ImportPage() {
  const { session } = await getContainer();
  if (!canImportAssets(session.user)) redirect('/inventario');
  return (
    <>
      <PageHeader
        title="Carga masiva de inventario"
        description="Registra cientos de herramientas, equipos y andamios desde un Excel."
      />
      <ImportForm />
    </>
  );
}
