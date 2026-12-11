import type { Metadata } from 'next';
import Link from 'next/link';
import { getMovementHistory } from '@/application/use-cases/get-movement-history';
import { canExport } from '@/domain/catalog';
import { MOVEMENT_CODE_PATTERN, movementCategory } from '@/domain/movement';
import { getContainer, withSessionGuard } from '@/infrastructure/container';
import { AuditPanel } from '@/presentation/components/audit-panel';
import { ExportLinks } from '@/presentation/components/export-links';
import { HistoryTimeline } from '@/presentation/components/history-timeline';
import { MovementChip } from '@/presentation/components/movement-chip';
import { PageHeader } from '@/presentation/components/page-header';
import { Pagination } from '@/presentation/components/pagination';
import { Card } from '@/presentation/components/ui/card';
import { ui } from '@/presentation/theme/tokens';

export const metadata: Metadata = { title: 'Historial de movimientos' };

const str = (v: string | string[] | undefined) => (typeof v === 'string' && v ? v : undefined);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** Fecha local (Colombia) → instante ISO. `end` = inicio del día siguiente. */
const toIso = (day: string | undefined, end = false) => {
  if (!day || !DATE.test(day)) return undefined;
  const date = new Date(`${day}T00:00:00-05:00`);
  if (end) date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString();
};

export default async function MovementsPage({ searchParams }: PageProps<'/movimientos'>) {
  const params = await searchParams;
  const type = str(params.type);
  const filters = {
    type: type && MOVEMENT_CODE_PATTERN.test(type) ? type : undefined,
    projectId: str(params.projectId),
    desde: str(params.desde),
    hasta: str(params.hasta),
  };
  const container = await getContainer();
  const role = container.session.user.role;
  const history = await withSessionGuard(() =>
    getMovementHistory(container, role, {
      type: filters.type,
      projectId: filters.projectId,
      from: toIso(filters.desde),
      to: toIso(filters.hasta, true),
      page: Number(str(params.page)) || 1,
    }),
  );

  const query = (extra: Record<string, string | undefined>) => {
    const merged = { ...filters, ...extra };
    const entries = Object.entries(merged).filter(([, v]) => v) as [string, string][];
    return new URLSearchParams(entries).toString();
  };
  const apiQuery = new URLSearchParams(
    Object.entries({
      type: filters.type,
      projectId: filters.projectId,
      from: toIso(filters.desde),
      to: toIso(filters.hasta, true),
    }).filter(([, v]) => v) as [string, string][],
  ).toString();

  return (
    <>
      <PageHeader
        title="Historial de movimientos"
        description="Consulta todas las entradas, salidas, traslados y devoluciones de tus equipos, y filtra por tipo, proyecto o fechas."
        actions={
          canExport(role) ? (
            <ExportLinks hrefBase={`/api/export/movimientos?${apiQuery}`} />
          ) : undefined
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <Link
          href={`/movimientos?${query({ type: undefined, page: undefined })}`}
          className={`rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${
            !filters.type
              ? 'bg-slate-900 text-white ring-transparent'
              : 'bg-white text-slate-600 ring-slate-200'
          }`}
        >
          Todos
        </Link>
        {history.types
          .filter((t) => t.active)
          .map((t) => (
            <MovementChip
              key={t.code}
              category={movementCategory(t.code)}
              label={t.name}
              active={filters.type === t.code}
              href={`/movimientos?${query({ type: t.code, page: undefined })}`}
            />
          ))}
      </div>

      <form
        className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end"
        role="search"
      >
        {filters.type && <input type="hidden" name="type" value={filters.type} />}
        <label className="text-xs font-medium text-slate-500">
          Proyecto
          <select
            name="projectId"
            defaultValue={filters.projectId ?? ''}
            className={`${ui.input} mt-1 block w-full lg:w-auto`}
          >
            <option value="">Todos los proyectos</option>
            {history.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} · {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-500">
          Desde
          <input
            type="date"
            name="desde"
            defaultValue={filters.desde}
            className={`${ui.input} mt-1 block w-full lg:w-auto`}
          />
        </label>
        <label className="text-xs font-medium text-slate-500">
          Hasta
          <input
            type="date"
            name="hasta"
            defaultValue={filters.hasta}
            className={`${ui.input} mt-1 block w-full lg:w-auto`}
          />
        </label>
        <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-1">
          <button className={`${ui.primary} flex-1 justify-center lg:flex-none`}>Filtrar</button>
          <Link
            href="/movimientos"
            className="rounded-xl px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            Limpiar filtros
          </Link>
        </div>
      </form>

      <div className={`grid grid-cols-1 gap-6 ${history.audit ? 'xl:grid-cols-3' : ''}`}>
        <Card title="Movimientos" className={history.audit ? 'xl:col-span-2' : ''}>
          <HistoryTimeline entries={history.entries} />
          <Pagination
            page={history.page}
            pages={history.pages}
            total={history.total}
            noun="movimientos"
            href={(n) => `/movimientos?${query({ page: String(n) })}`}
          />
        </Card>
        {history.audit && <AuditPanel entries={history.audit} />}
      </div>
    </>
  );
}
