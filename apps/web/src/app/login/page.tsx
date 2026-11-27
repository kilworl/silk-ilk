import type { Metadata } from 'next';
import { LoginForm } from '@/presentation/components/login-form';

export const metadata: Metadata = { title: 'Ingresar' };

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const { expired } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-900 px-4">
      <div className="w-full max-w-sm rounded-xl bg-white p-8 shadow-xl">
        <p className="text-2xl font-bold tracking-wide text-slate-900">SILK</p>
        <p className="mb-6 text-sm text-slate-500">
          Control de herramientas y andamios · ILK Ingeniería
        </p>
        <LoginForm expired={expired === '1'} />
      </div>
    </main>
  );
}
