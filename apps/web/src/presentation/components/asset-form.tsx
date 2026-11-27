'use client';

import { useActionState } from 'react';
import { ASSET_TYPES, ASSET_TYPE_LABEL } from '@/domain/asset';
import { createAssetAction, type AssetFormState } from '../actions/asset-actions';

const input =
  'mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-sky-500 focus:outline-none';

function FieldError({ message }: { message?: string }) {
  return message ? <p className="mt-1 text-xs text-rose-600">{message}</p> : null;
}

export function AssetForm() {
  const [state, action, pending] = useActionState<AssetFormState, FormData>(createAssetAction, {});
  return (
    <form
      action={action}
      className="max-w-xl space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
    >
      {state.message && (
        <p className="rounded-md bg-rose-50 p-3 text-sm text-rose-700">{state.message}</p>
      )}
      <label className="block text-sm font-medium text-slate-700">
        Tipo
        <select name="type" required defaultValue="" className={input}>
          <option value="" disabled>
            Selecciona…
          </option>
          {ASSET_TYPES.map((t) => (
            <option key={t} value={t}>
              {ASSET_TYPE_LABEL[t]}
            </option>
          ))}
        </select>
        <FieldError message={state.errors?.type} />
      </label>
      <label className="block text-sm font-medium text-slate-700">
        Nombre
        <input
          name="name"
          required
          minLength={3}
          maxLength={120}
          placeholder='Ej. Taladro percutor 1/2"'
          className={input}
        />
        <FieldError message={state.errors?.name} />
      </label>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          Marca
          <input name="brand" maxLength={80} className={input} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Serial
          <input name="serial" maxLength={80} className={input} />
        </label>
      </div>
      <label className="block text-sm font-medium text-slate-700">
        Ubicación inicial
        <input name="location" maxLength={200} placeholder="Bodega" className={input} />
      </label>
      <p className="text-xs text-slate-500">
        El código y la etiqueta QR se generan automáticamente al guardar.
      </p>
      <button
        disabled={pending}
        className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60"
      >
        {pending ? 'Guardando…' : 'Registrar activo'}
      </button>
    </form>
  );
}
