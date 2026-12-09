'use client';

import { useActionState, useEffect, useRef } from 'react';
import { ASSET_STATUS_LABEL, ASSET_STATUSES } from '@/domain/asset';
import type { MovementTypeDefinition } from '@/domain/movement';
import {
  createMovementTypeAction,
  updateMovementTypeAction,
  type MovementTypeFormState,
} from '../actions/movement-type-actions';

const input =
  'mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none';

/** "baja" es terminal: ningún tipo puede salir de ese estado. */
const ORIGIN_STATUSES = ASSET_STATUSES.filter((s) => s !== 'baja');

export function MovementTypeForm({ type }: { type?: MovementTypeDefinition }) {
  const editing = Boolean(type);
  const [state, action, pending] = useActionState<MovementTypeFormState, FormData>(
    type ? updateMovementTypeAction.bind(null, type.id) : createMovementTypeAction,
    {},
  );
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);

  return (
    <form
      ref={ref}
      action={action}
      key={type?.id ?? 'new'}
      className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm md:grid-cols-2"
    >
      <h2 className="text-sm font-semibold md:col-span-2">
        {editing ? `Editar «${type?.name}»` : 'Nuevo tipo de movimiento'}
      </h2>
      {state.message && <p className="text-sm text-rose-700 md:col-span-2">{state.message}</p>}
      {state.ok && !editing && (
        <p className="rounded-md bg-emerald-50 p-2 text-sm text-emerald-800 md:col-span-2">
          Tipo creado. Ya aparece en los activos que cumplan las condiciones.
        </p>
      )}
      <label className="text-sm font-medium">
        Nombre
        <input
          name="name"
          required
          minLength={3}
          maxLength={60}
          defaultValue={type?.name}
          className={input}
          placeholder="Inspección de seguridad"
        />
        {state.errors?.name && <p className="text-xs text-rose-600">{state.errors.name}</p>}
      </label>
      <label className="text-sm font-medium">
        Código
        <input
          name="code"
          required={!editing}
          disabled={editing}
          defaultValue={type?.code}
          pattern="[a-z][a-z0-9_]{2,39}"
          className={`${input} font-mono disabled:bg-slate-100`}
          placeholder="inspeccion_seguridad"
        />
        <span className="text-xs font-normal text-slate-500">
          Minúsculas, números y guion bajo. No se puede cambiar después.
        </span>
        {state.errors?.code && <p className="text-xs text-rose-600">{state.errors.code}</p>}
      </label>
      <label className="text-sm font-medium md:col-span-2">
        Descripción (opcional)
        <input
          name="description"
          maxLength={300}
          defaultValue={type?.description ?? ''}
          className={input}
        />
      </label>
      <fieldset className="text-sm">
        <legend className="font-medium">Aplica cuando el activo está…</legend>
        <div className="mt-2 grid grid-cols-2 gap-1">
          {ORIGIN_STATUSES.map((s) => (
            <label key={s} className="flex items-center gap-2">
              <input
                type="checkbox"
                name="fromStatuses"
                value={s}
                defaultChecked={type?.fromStatuses.includes(s)}
              />
              {ASSET_STATUS_LABEL[s]}
            </label>
          ))}
        </div>
        {state.errors?.fromStatuses && (
          <p className="text-xs text-rose-600">{state.errors.fromStatuses}</p>
        )}
      </fieldset>
      <div className="space-y-4">
        <label className="block text-sm font-medium">
          Estado resultante
          <select name="toStatus" defaultValue={type?.toStatus ?? ''} className={input}>
            <option value="">Sin cambio (solo deja registro)</option>
            {ASSET_STATUSES.map((s) => (
              <option key={s} value={s}>
                {ASSET_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
          {state.errors?.toStatus && (
            <p className="text-xs text-rose-600">{state.errors.toStatus}</p>
          )}
        </label>
        <fieldset className="space-y-1 text-sm">
          <legend className="font-medium">Al registrarlo se exige…</legend>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="requiresProject" defaultChecked={type?.requiresProject} />
            Proyecto
          </label>
          {state.errors?.requiresProject && (
            <p className="text-xs text-rose-600">{state.errors.requiresProject}</p>
          )}
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              name="requiresResponsible"
              defaultChecked={type?.requiresResponsible}
            />
            Responsable
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="requiresPhotos" defaultChecked={type?.requiresPhotos} />
            Al menos una foto de evidencia
          </label>
        </fieldset>
      </div>
      <div className="flex gap-3 md:col-span-2">
        <button
          disabled={pending}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {pending ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear tipo'}
        </button>
        {editing && (
          <a href="/tipos-movimiento" className="px-2 py-2 text-sm text-slate-600 hover:underline">
            Cancelar
          </a>
        )}
      </div>
    </form>
  );
}
