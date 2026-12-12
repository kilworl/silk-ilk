import { NextResponse } from 'next/server';
import { requireSession } from '@/infrastructure/auth/session';

const resolveApiV1Base = (): string => {
  const raw =
    process.env.SILK_API_URL ??
    process.env.API_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    'http://localhost:3333/api/v1';
  const trimmed = raw.replace(/\/+$/, '');
  return trimmed.endsWith('/api/v1') ? trimmed : `${trimmed}/api/v1`;
};

export async function GET() {
  const session = await requireSession();
  try {
    const upstream = await fetch(`${resolveApiV1Base()}/users?role=bodega,campo`, {
      headers: { authorization: `Bearer ${session.token}`, accept: 'application/json' },
      cache: 'no-store',
    });
    const data: unknown = await upstream.json().catch(() => null);
    return NextResponse.json(data, { status: upstream.status });
  } catch {
    return NextResponse.json(
      { error: { code: 'API_UNREACHABLE', message: 'No se pudo cargar la lista de conductores.' } },
      { status: 502 },
    );
  }
}
