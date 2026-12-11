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

type ResourceItemRouteContext = {
  params: Promise<{ resource: string; id: string }>;
};

export async function PATCH(request: NextRequest, { params }: ResourceItemRouteContext) {
  const { resource, id } = await params;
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

  if (!id || id.trim().length === 0) {
    return NextResponse.json(
      {
        error: {
          code: 'INVALID_ID',
          message: 'El identificador del recurso es obligatorio.',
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
  const targetUrl = `${resolveApiV1Base()}/phase1/${resource}/${encodeURIComponent(id)}${query}`;

  try {
    const upstream = await fetch(targetUrl, {
      method: 'PATCH',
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
          message: `No se pudo actualizar /phase1/${resource}/${id} en el servidor.`,
        },
      },
      { status: 502 },
    );
  }
}
