'use client';

import { useActionState, useEffect } from 'react';
import { ROLE_LABEL, ROLES } from '@/domain/catalog';
import { createUserAction, type CatalogFormState } from '../actions/catalog-actions';

const input =
  'mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none';

export function UserForm() {
  const [state, action, pending] = useActionState<CatalogFormState, FormData>(createUserAction, {});
  useEffect(() => {
    if (state.ok) (document.getElementById('user-form') as HTMLFormElement | null)?.reset();
  }, [state]);
  return (
    <form
      id="user-form"
      action={action}
      className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm md:grid-cols-2"
    >
      <h2 className="md:col-span-2 text-sm font-semibold">Nuevo usuario</h2>
      {state.message && <p className="md:col-span-2 text-sm text-rose-700">{state.message}</p>}
      <label className="text-sm font-medium">
        Nombre
        <input name="name" required minLength={3} className={input} />
        {state.errors?.name && <p className="text-xs text-rose-600">{state.errors.name}</p>}
      </label>
      <label className="text-sm font-medium">
        Correo
        <input name="email" type="email" required className={input} />
        {state.errors?.email && <p className="text-xs text-rose-600">{state.errors.email}</p>}
      </label>
      <label className="text-sm font-medium">
        Rol
        <select name="role" required defaultValue="campo" className={input}>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium">
        Contraseña inicial
        <input name="password" type="password" required minLength={8} className={input} />
        {state.errors?.password && <p className="text-xs text-rose-600">{state.errors.password}</p>}
      </label>
      <div className="md:col-span-2">
        <button
          disabled={pending}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {pending ? 'Guardando…' : 'Crear usuario'}
        </button>
      </div>
    </form>
  );
}
