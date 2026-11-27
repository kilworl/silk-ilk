'use server';

import { redirect } from 'next/navigation';
import { AppError } from '@/domain/errors';
import { clearSession, saveSession } from '@/infrastructure/auth/session';
import { authGateway } from '@/infrastructure/container';

export interface LoginState {
  error?: string;
}

export async function loginAction(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get('email') ?? '').trim();
  const password = String(form.get('password') ?? '');
  if (!email || !password) return { error: 'Escribe tu correo y contraseña.' };

  try {
    await saveSession(await authGateway().login(email, password));
  } catch (error) {
    return { error: error instanceof AppError ? error.message : 'No se pudo iniciar sesión.' };
  }
  redirect('/inventario');
}

export async function logoutAction(): Promise<void> {
  await clearSession();
  redirect('/login');
}
