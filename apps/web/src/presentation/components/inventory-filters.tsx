import Link from 'next/link';
import { ASSET_STATUSES, ASSET_STATUS_LABEL, ASSET_TYPES, ASSET_TYPE_LABEL } from '@/domain/asset';
import type { Project } from '@/domain/catalog';

export interface FilterValues {
  q?: string;
  status?: string;
  type?: string;
  projectId?: string;
}

const select =
  'rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-sky-500 focus:outline-none';

/** Filtros por GET: la URL es el estado, así se pueden compartir y guardar. */
export function InventoryFilters({
  values,
  projects,
}: {
  values: FilterValues;
  projects: Project[];
}) {
  return (
    <form className="mb-4 flex flex-wrap gap-2" role="search">
      <input
        name="q"
        defaultValue={values.q}
        placeholder="Buscar por código, nombre, marca o serial"
        className={`${select} min-w-64 flex-1`}
      />
      <select
        name="status"
        defaultValue={values.status ?? ''}
        className={select}
        aria-label="Estado"
      >
        <option value="">Todos los estados</option>
        {ASSET_STATUSES.map((s) => (
          <option key={s} value={s}>
            {ASSET_STATUS_LABEL[s]}
          </option>
        ))}
      </select>
      <select name="type" defaultValue={values.type ?? ''} className={select} aria-label="Tipo">
        <option value="">Todos los tipos</option>
        {ASSET_TYPES.map((t) => (
          <option key={t} value={t}>
            {ASSET_TYPE_LABEL[t]}
          </option>
        ))}
      </select>
      <select
        name="projectId"
        defaultValue={values.projectId ?? ''}
        className={select}
        aria-label="Proyecto"
      >
        <option value="">Todos los proyectos</option>
        {projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.code} · {p.name}
          </option>
        ))}
      </select>
      <button className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700">
        Filtrar
      </button>
      <Link href="/inventario" className="px-2 py-2 text-sm text-slate-500 hover:text-slate-900">
        Limpiar
      </Link>
    </form>
  );
}
