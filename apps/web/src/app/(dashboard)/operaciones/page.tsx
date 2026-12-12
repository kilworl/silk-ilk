import type { Metadata } from 'next';
import { requireSession } from '@/infrastructure/auth/session';
import { getContainer, withSessionGuard } from '@/infrastructure/container';
import { OperationsHub } from '@/presentation/components/phase1/operations-hub';

export const metadata: Metadata = {
  title: 'Centro de Control Fase 1 · Operaciones Mamonal',
};

export default async function OperacionesPage() {
  const { user } = await requireSession();
  const container = await getContainer();
  const projects = await withSessionGuard(() => container.catalog.projects());
  return (
    <OperationsHub
      userRole={user.role}
      permissions={user.permissions}
      userName={user.name}
      projects={projects.filter((p) => p.active)}
    />
  );
}
