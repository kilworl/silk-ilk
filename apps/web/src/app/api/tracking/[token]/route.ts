import { NextRequest, NextResponse } from 'next/server';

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

type TokenRouteContext = {
  params: Promise<{ token: string }>;
};

export async function GET(_request: NextRequest, { params }: TokenRouteContext) {
  const { token } = await params;
  const targetUrl = `${resolveApiV1Base()}/tracking/public/${encodeURIComponent(token)}`;

  try {
    const upstream = await fetch(targetUrl, {
      method: 'GET',
      headers: {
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
          message: 'No se pudo consultar el despacho en el servidor.',
        },
      },
      { status: 502 },
    );
  }
}

export async function POST(request: NextRequest, { params }: TokenRouteContext) {
  const { token } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: {
          code: 'INVALID_JSON',
          message: 'El cuerpo del reporte GPS no es un JSON válido.',
        },
      },
      { status: 400 },
    );
  }

  const targetUrl = `${resolveApiV1Base()}/tracking/public/${encodeURIComponent(token)}/ping`;

  try {
    const upstream = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify(body),
      cache: 'no-store',
    });

    const data = await parseJsonSafe(upstream);
    return NextResponse.json(data, { status: upstream.status });
  } catch {
    return NextResponse.json(
      {
        error: {
          code: 'API_UNREACHABLE',
          message: 'No se pudo enviar la posición GPS al servidor.',
        },
      },
      { status: 502 },
    );
  }
}
