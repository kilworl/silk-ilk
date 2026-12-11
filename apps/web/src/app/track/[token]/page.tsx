import type { Metadata } from 'next';
import { DriverLiveTracker } from '@/presentation/components/phase1/driver-live-tracker';

export const metadata: Metadata = {
  title: 'GPS en vivo · Despacho SILK',
  description:
    'Transmisión de ubicación GPS en tiempo real para conductores y bodegueros de ILK Ingeniería.',
};

type TrackPageProps = {
  params: Promise<{ token: string }>;
};

export default async function PublicDriverTrackPage({ params }: TrackPageProps) {
  const { token } = await params;

  return (
    <main className="min-h-screen bg-slate-100/90 px-3 py-5 sm:px-6 sm:py-8">
      <DriverLiveTracker token={token} />
    </main>
  );
}
