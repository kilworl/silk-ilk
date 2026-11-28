import 'server-only';
import { AppError } from '@/domain/errors';

const baseUrl = () => process.env.SILK_API_URL ?? 'http://localhost:3333/api/v1';

export type ApiClient = {
  request: <T>(path: string, init?: RequestInit) => Promise<T>;
  download: (path: string) => Promise<{ body: ArrayBuffer; filename: string; contentType: string }>;
};

const filenameOf = (header: string | null): string => {
  const match = header?.match(/filename="?([^"]+)"?/i);
  return match?.[1] ?? 'export.bin';
};

/** Cliente HTTP mínimo: agrega el token, serializa JSON y traduce errores de la API. */
export const createApiClient = (token?: string): ApiClient => {
  const headersFor = (init: RequestInit = {}, json = true) => {
    const headers = new Headers(init.headers);
    if (json && init.body) headers.set('content-type', 'application/json');
    if (token) headers.set('authorization', `Bearer ${token}`);
    return headers;
  };

  const request: ApiClient['request'] = async <T>(path: string, init: RequestInit = {}) => {
    let response: Response;
    try {
      response = await fetch(`${baseUrl()}${path}`, {
        ...init,
        headers: headersFor(init),
        cache: 'no-store',
      });
    } catch {
      throw new AppError('API_UNREACHABLE', 'No se pudo conectar con la API de SILK.');
    }
    const body = (await response.json().catch(() => null)) as
      (T & { error?: { code: string; message: string } }) | null;
    if (!response.ok) {
      throw new AppError(
        body?.error?.code ?? 'HTTP_ERROR',
        body?.error?.message ?? `Error ${response.status}`,
        response.status,
      );
    }
    return body as T;
  };

  const download: ApiClient['download'] = async (path) => {
    let response: Response;
    try {
      response = await fetch(`${baseUrl()}${path}`, {
        headers: headersFor({}, false),
        cache: 'no-store',
      });
    } catch {
      throw new AppError('API_UNREACHABLE', 'No se pudo conectar con la API de SILK.');
    }
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        error?: { code: string; message: string };
      } | null;
      throw new AppError(
        body?.error?.code ?? 'HTTP_ERROR',
        body?.error?.message ?? `Error ${response.status}`,
        response.status,
      );
    }
    return {
      body: await response.arrayBuffer(),
      filename: filenameOf(response.headers.get('content-disposition')),
      contentType: response.headers.get('content-type') ?? 'application/octet-stream',
    };
  };

  return { request, download };
};
