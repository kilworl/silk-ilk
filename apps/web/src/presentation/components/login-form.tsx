'use client';

import { useActionState } from 'react';
import { loginAction, type LoginState } from '../actions/auth-actions';

const input =
  'mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20';

export function LoginForm({ expired }: { expired: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, {});
  return (
    <form action={action} className="space-y-4">
      {expired && !state.error && (
        <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
          Tu sesión expiró. Ingresa de nuevo.
        </p>
      )}
      {state.error && (
        <p className="rounded-md bg-rose-50 p-3 text-sm text-rose-700">{state.error}</p>
      )}
      <label className="block text-sm font-medium text-slate-700">
        Correo
        <input name="email" type="email" autoComplete="email" required className={input} />
      </label>
      <label className="block text-sm font-medium text-slate-700">
        Contraseña
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={input}
        />
      </label>
      <button
        disabled={pending}
        className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-blue-500 disabled:opacity-60"
      >
        {pending ? 'Ingresando…' : 'Ingresar'}
      </button>
    </form>
  );
}
