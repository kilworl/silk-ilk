import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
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

/** Para server components protegidos: devuelve la sesión o redirige al login. */
export const requireSession = async (): Promise<Session> => {
  const session = await readSession();
  if (!session) redirect('/login');
  return session;
};

export const clearSession = async (): Promise<void> => {
  (await cookies()).delete(COOKIE);
};
