import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { canManageAssets } from '@/domain/catalog';
import { requireSession } from '@/infrastructure/auth/session';
import { AssetForm } from '@/presentation/components/asset-form';
import { PageHeader } from '@/presentation/components/page-header';

export const metadata: Metadata = { title: 'Nuevo activo' };

export default async function NewAssetPage() {
  const { user } = await requireSession();
  if (!canManageAssets(user.role)) redirect('/inventario');
  return (
    <>
      <PageHeader
        title="Registrar activo"
        description="Herramienta, equipo, andamio o componente."
      />
      <AssetForm />
    </>
  );
}
