import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/infrastructure/auth/session';

const ALLOWED_RESOURCES = new Set(['rentals', 'purchases', 'materials', 'documents']);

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

type ResourceRouteContext = {
  params: Promise<{ resource: string }>;
};

export async function GET(request: NextRequest, { params }: ResourceRouteContext) {
  const { resource } = await params;
  if (!ALLOWED_RESOURCES.has(resource)) {
    return NextResponse.json(
      {
        error: {
          code: 'INVALID_RESOURCE',
          message: `Recurso Phase 1 no permitido: ${resource}`,
        },
      },
      { status: 400 },
    );
  }

  const session = await requireSession();
  const query = request.nextUrl.search;
  const targetUrl = `${resolveApiV1Base()}/phase1/${resource}${query}`;

  try {
    const upstream = await fetch(targetUrl, {
      method: 'GET',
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
          message: `No se pudo consultar /phase1/${resource} en el servidor.`,
        },
      },
      { status: 502 },
    );
  }
}

export async function POST(request: NextRequest, { params }: ResourceRouteContext) {
  const { resource } = await params;
  if (!ALLOWED_RESOURCES.has(resource)) {
    return NextResponse.json(
      {
        error: {
          code: 'INVALID_RESOURCE',
          message: `Recurso Phase 1 no permitido: ${resource}`,
        },
      },
      { status: 400 },
    );
  }

  const session = await requireSession();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: {
          code: 'INVALID_JSON',
          message: 'El cuerpo de la solicitud no es un JSON válido.',
        },
      },
      { status: 400 },
    );
  }

  const query = request.nextUrl.search;
  const targetUrl = `${resolveApiV1Base()}/phase1/${resource}${query}`;

  try {
    const upstream = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${session.token}`,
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
          message: `No se pudo crear el registro en /phase1/${resource}.`,
        },
      },
      { status: 502 },
    );
  }
}
