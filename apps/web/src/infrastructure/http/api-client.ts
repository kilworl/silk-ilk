import 'server-only';
import { AppError } from '@/domain/errors';

const baseUrl = () => process.env.SILK_API_URL ?? 'http://localhost:3333/api/v1';

export type ApiClient = <T>(path: string, init?: RequestInit) => Promise<T>;

/** Cliente HTTP mínimo: agrega el token, serializa JSON y traduce errores de la API. */
export const createApiClient =
  (token?: string): ApiClient =>
  async <T>(path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (init.body) headers.set('content-type', 'application/json');
    if (token) headers.set('authorization', `Bearer ${token}`);

    let response: Response;
    try {
      response = await fetch(`${baseUrl()}${path}`, { ...init, headers, cache: 'no-store' });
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
