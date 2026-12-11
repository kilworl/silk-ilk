import type { Metadata } from 'next';
import { requireSession } from '@/infrastructure/auth/session';
import { OperationsHub } from '@/presentation/components/phase1/operations-hub';

export const metadata: Metadata = {
  title: 'Centro de Control Fase 1 · Operaciones Mamonal',
};

export default async function OperacionesPage() {
  const { user } = await requireSession();
  return <OperationsHub userRole={user.role} userName={user.name} />;
}
