import { NextRequest, NextResponse } from 'next/server';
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

const parseJsonSafe = async (response: Response): Promise<unknown> => {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
};

type NotificationReadContext = {
  params: Promise<{ id: string }>;
};

export async function POST(_request: NextRequest, { params }: NotificationReadContext) {
  const session = await requireSession();
  const { id } = await params;
  const targetUrl = `${resolveApiV1Base()}/notifications/${encodeURIComponent(id)}/read`;

  try {
    const upstream = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${session.token}`,
        accept: 'application/json',
      },
      cache: 'no-store',
    });

    const data = await parseJsonSafe(upstream);
    return NextResponse.json(data, { status: upstream.status });
  } catch {
    return NextResponse.json(
      {
        error: {
          code: 'API_UNREACHABLE',
          message: 'No se pudo marcar la notificación como leída.',
        },
      },
      { status: 502 },
    );
  }
}
