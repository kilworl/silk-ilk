import { Search } from 'lucide-react';
import Link from 'next/link';
import { ASSET_STATUSES, ASSET_STATUS_LABEL, ASSET_TYPES, ASSET_TYPE_LABEL } from '@/domain/asset';
import type { Project } from '@/domain/catalog';
import { ui } from '../theme/tokens';

export interface FilterValues {
  q?: string;
  status?: string;
  type?: string;
  projectId?: string;
}

/** Filtros por GET: la URL es el estado, así se pueden compartir y guardar. */
export function InventoryFilters({
  values,
  projects,
}: {
  values: FilterValues;
  projects: Project[];
}) {
  return (
    <form className={`${ui.card} mb-4 flex flex-wrap items-end gap-3 p-4`} role="search">
      <label className="relative min-w-64 flex-1">
        <span className="sr-only">Buscar</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          name="q"
          defaultValue={values.q}
          placeholder="Buscar por código, nombre, marca o serial"
          className={`${ui.input} w-full pl-9`}
        />
      </label>
      <select name="type" defaultValue={values.type ?? ''} className={ui.input} aria-label="Tipo">
        <option value="">Tipo: todos</option>
        {ASSET_TYPES.map((t) => (
          <option key={t} value={t}>
            {ASSET_TYPE_LABEL[t]}
          </option>
        ))}
      </select>
      <select
        name="status"
        defaultValue={values.status ?? ''}
        className={ui.input}
        aria-label="Estado"
      >
        <option value="">Estado: todos</option>
        {ASSET_STATUSES.map((s) => (
          <option key={s} value={s}>
            {ASSET_STATUS_LABEL[s]}
          </option>
        ))}
      </select>
      <select
        name="projectId"
        defaultValue={values.projectId ?? ''}
        className={ui.input}
        aria-label="Ubicación / proyecto"
      >
        <option value="">Ubicación: todos los proyectos</option>
        {projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.code} · {p.name}
          </option>
        ))}
      </select>
      <button className={ui.primary}>Filtrar</button>
      <Link href="/inventario" className="px-2 py-2 text-sm text-slate-500 hover:text-slate-900">
        Limpiar
      </Link>
    </form>
  );
}
