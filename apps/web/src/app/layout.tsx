import type { Metadata, Viewport } from 'next';
import { Toaster } from 'sonner';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'SILK · Control de activos', template: '%s · SILK' },
  description: 'Control de herramientas, equipos y andamios con QR para ILK Ingeniería.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#f5f7fb',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        {children}
        <Toaster
          position="top-center"
          richColors
          closeButton
          toastOptions={{
            className: 'rounded-2xl border border-slate-200/80 shadow-lg font-sans',
          }}
        />
      </body>
    </html>
  );
}
