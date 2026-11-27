import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'SILK · Control de activos', template: '%s · SILK' },
  description: 'Control de herramientas, equipos y andamios con QR para ILK Ingeniería.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
