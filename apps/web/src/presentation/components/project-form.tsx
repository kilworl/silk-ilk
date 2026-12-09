'use client';

import { useActionState, useEffect } from 'react';
import { createProjectAction, type CatalogFormState } from '../actions/catalog-actions';

const input =
  'mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none';

export function ProjectForm() {
  const [state, action, pending] = useActionState<CatalogFormState, FormData>(
    createProjectAction,
    {},
  );
  useEffect(() => {
    if (state.ok) (document.getElementById('project-form') as HTMLFormElement | null)?.reset();
  }, [state]);
  return (
    <form
      id="project-form"
      action={action}
      className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm md:grid-cols-2"
    >
      <h2 className="md:col-span-2 text-sm font-semibold">Nuevo proyecto</h2>
      {state.message && <p className="md:col-span-2 text-sm text-rose-700">{state.message}</p>}
      <label className="text-sm font-medium">
        Código
        <input name="code" required className={input} placeholder="OBR-003" />
        {state.errors?.code && <p className="text-xs text-rose-600">{state.errors.code}</p>}
      </label>
      <label className="text-sm font-medium">
        Nombre
        <input name="name" required minLength={3} className={input} />
        {state.errors?.name && <p className="text-xs text-rose-600">{state.errors.name}</p>}
      </label>
      <label className="text-sm font-medium">
        Cliente
        <input name="client" className={input} />
      </label>
      <label className="text-sm font-medium">
        Ubicación
        <input name="location" className={input} />
      </label>
      <div className="md:col-span-2">
        <button
          disabled={pending}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {pending ? 'Guardando…' : 'Crear proyecto'}
        </button>
      </div>
    </form>
  );
}
