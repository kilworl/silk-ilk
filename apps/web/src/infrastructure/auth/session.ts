import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import type { Session } from '@/domain/catalog';

const COOKIE = 'silk_session';
const MAX_AGE = 60 * 60 * 12;

export const saveSession = async (session: Session): Promise<void> => {
  (await cookies()).set(COOKIE, JSON.stringify(session), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE,
  });
};

export const readSession = async (): Promise<Session | null> => {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Session;
  } catch {
    return null;
  }
};

const apiBase = () => process.env.SILK_API_URL ?? 'http://localhost:3333/api/v1';

/**
 * Permisos actuales desde la API (no los guardados al iniciar sesión), para que un cambio
 * del admin se note en la siguiente carga. `cache` evita repetir la consulta en una misma página.
 */
const loadSession = cache(async (): Promise<Session | null> => {
  const session = await readSession();
  if (!session) return null;
  try {
    const res = await fetch(`${apiBase()}/auth/me`, {
      headers: { authorization: `Bearer ${session.token}` },
      cache: 'no-store',
    });
    if (res.status === 401) return null;
    if (res.ok) {
      const body = (await res.json()) as { permissions?: string[] };
      if (Array.isArray(body.permissions)) {
        return { ...session, user: { ...session.user, permissions: body.permissions } };
      }
    }
  } catch {
    // API caída: se usan los permisos guardados al iniciar sesión.
  }
  return { ...session, user: { ...session.user, permissions: session.user.permissions ?? [] } };
});

/** Para server components protegidos: devuelve la sesión o redirige al login. */
export const requireSession = async (): Promise<Session> => {
  const hadCookie = (await readSession()) !== null;
  const session = await loadSession();
  if (!session) redirect(hadCookie ? '/login?expired=1' : '/login');
  return session;
};

export const clearSession = async (): Promise<void> => {
  (await cookies()).delete(COOKIE);
};
