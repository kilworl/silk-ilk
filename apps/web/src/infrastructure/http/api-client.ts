import 'server-only';
import { AppError } from '@/domain/errors';

const baseUrl = () => process.env.SILK_API_URL ?? 'http://localhost:3333/api/v1';

export type ApiClient = {
  request: <T>(path: string, init?: RequestInit) => Promise<T>;
  download: (path: string) => Promise<{ body: ArrayBuffer; filename: string; contentType: string }>;
  /** Envía un cuerpo binario. `accept` lista estados no-2xx que traen un cuerpo útil (p. ej. 422). */
  upload: <T>(
    path: string,
    body: ArrayBuffer,
    contentType: string,
    accept?: number[],
  ) => Promise<T>;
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

  const upload: ApiClient['upload'] = async <T>(
    path: string,
    body: ArrayBuffer,
    contentType: string,
    accept: number[] = [],
  ) => {
    let response: Response;
    try {
      response = await fetch(`${baseUrl()}${path}`, {
        method: 'POST',
        body,
        headers: (() => {
          const h = headersFor({}, false);
          h.set('content-type', contentType);
          return h;
        })(),
        cache: 'no-store',
      });
    } catch {
      throw new AppError('API_UNREACHABLE', 'No se pudo conectar con la API de SILK.');
    }
    const json = (await response.json().catch(() => null)) as
      (T & { error?: { code: string; message: string } }) | null;
    if (!response.ok && !accept.includes(response.status)) {
      throw new AppError(
        json?.error?.code ?? 'HTTP_ERROR',
        json?.error?.message ?? `Error ${response.status}`,
        response.status,
      );
    }
    return json as T;
  };

  return { request, download, upload };
};
