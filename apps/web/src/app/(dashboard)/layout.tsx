import { requireSession } from '@/infrastructure/auth/session';
import { Sidebar } from '@/presentation/components/sidebar';
import { Topbar } from '@/presentation/components/topbar';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireSession();
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Sidebar access={{ permissions: user.permissions }} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar user={user} />
        <main className="flex-1 px-4 pb-24 pt-4 md:px-8 md:py-6">{children}</main>
      </div>
    </div>
  );
}
