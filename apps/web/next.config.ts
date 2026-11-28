import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  experimental: {
    // La carga masiva sube el Excel por Server Action (la API acepta hasta 4 MB).
    serverActions: { bodySizeLimit: '4mb' },
  },
};

export default nextConfig;
