import type { Metadata } from 'next';
import { OperationsHub } from '@/presentation/components/phase1/operations-hub';

export const metadata: Metadata = {
  title: 'Centro de Control Fase 1 · Operaciones Mamonal',
};

export default function OperacionesPage() {
  return <OperationsHub />;
}
