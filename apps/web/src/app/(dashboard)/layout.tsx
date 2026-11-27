import { requireSession } from '@/infrastructure/auth/session';
import { Sidebar } from '@/presentation/components/sidebar';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireSession();
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Sidebar user={user} />
      <main className="flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
