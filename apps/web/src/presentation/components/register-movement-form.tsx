'use client';

import { useState } from 'react';
import type { Project, User } from '@/domain/catalog';
import { MOVEMENT_LABEL, type MovementType } from '@/domain/movement';
import { presignUploadAction, registerMovementAction } from '../actions/movement-actions';

const input =
  'mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-sky-500 focus:outline-none';

export function RegisterMovementForm({
  assetId,
  allowed,
  projects,
  users,
}: {
  assetId: string;
  allowed: MovementType[];
  projects: Project[];
  users: User[];
}) {
  const [type, setType] = useState<MovementType>(allowed[0] ?? 'salida');
  const [message, setMessage] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const assigns = type === 'salida' || type === 'traslado';

  if (allowed.length === 0) return null;

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    setErrors({});
    const form = event.currentTarget;
    const data = new FormData(form);
    const files = [
      ...((form.elements.namedItem('photos') as HTMLInputElement | null)?.files ?? []),
    ];
    try {
      const photoKeys: string[] = [];
      for (const file of files.slice(0, 5)) {
        const signed = await presignUploadAction(file.type || 'image/jpeg', file.size);
        const uploaded = await fetch(signed.uploadUrl, {
          method: signed.method,
          headers: signed.headers,
          body: file,
        });
        if (!uploaded.ok) throw new Error('No se pudo subir la foto.');
        photoKeys.push(signed.key);
      }
      const result = await registerMovementAction(allowed, {
        assetId,
        type: data.get('type'),
        projectId: data.get('projectId') || undefined,
        responsibleId: data.get('responsibleId') || undefined,
        location: data.get('location') || undefined,
        notes: data.get('notes') || undefined,
        expectedReturnAt: data.get('expectedReturnAt') || undefined,
        clientId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        photoKeys,
      });
      if (!result.ok) {
        setErrors(result.errors ?? {});
        setMessage(result.message ?? 'Revisa los datos del movimiento.');
        return;
      }
      form.reset();
      setType(allowed[0] ?? 'salida');
      setMessage('Movimiento registrado.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo registrar el movimiento.');
    } finally {
      setPending(false);
    }
  };

  return (
    <form
      onSubmit={onSubmit}
      className="mt-6 space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
    >
      <h2 className="text-lg font-semibold">Registrar movimiento</h2>
      {message && (
        <p
          className={`rounded-md p-3 text-sm ${message.includes('registrado') ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}
        >
          {message}
        </p>
      )}
      <label className="block text-sm font-medium text-slate-700">
        Tipo
        <select
          name="type"
          value={type}
          onChange={(e) => setType(e.target.value as MovementType)}
          className={input}
        >
          {allowed.map((t) => (
            <option key={t} value={t}>
              {MOVEMENT_LABEL[t]}
            </option>
          ))}
        </select>
        {errors.type && <p className="mt-1 text-xs text-rose-600">{errors.type}</p>}
      </label>
      {assigns && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">
            Proyecto destino
            <select name="projectId" required className={input} defaultValue="">
              <option value="" disabled>
                Selecciona…
              </option>
              {projects
                .filter((p) => p.active !== false)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} · {p.name}
                  </option>
                ))}
            </select>
            {errors.projectId && <p className="mt-1 text-xs text-rose-600">{errors.projectId}</p>}
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Responsable
            <select name="responsibleId" required className={input} defaultValue="">
              <option value="" disabled>
                Selecciona…
              </option>
              {users
                .filter((u) => u.active !== false)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
            </select>
            {errors.responsibleId && (
              <p className="mt-1 text-xs text-rose-600">{errors.responsibleId}</p>
            )}
          </label>
        </div>
      )}
      <label className="block text-sm font-medium text-slate-700">
        Ubicación (opcional)
        <input name="location" maxLength={200} className={input} />
      </label>
      <label className="block text-sm font-medium text-slate-700">
        Comentario (opcional)
        <textarea name="notes" maxLength={500} rows={2} className={input} />
      </label>
      <label className="block text-sm font-medium text-slate-700">
        Evidencias (hasta 5 fotos)
        <input
          name="photos"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className={`${input} file:mr-3`}
        />
      </label>
      <button
        disabled={pending}
        className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60"
      >
        {pending ? 'Guardando…' : 'Guardar movimiento'}
      </button>
    </form>
  );
}
