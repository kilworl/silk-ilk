import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getAuditLog } from '@/application/use-cases/get-audit-log';
import {
  AUDIT_ACTION_LABEL,
  AUDIT_ACTIONS,
  AUDIT_ENTITIES,
  AUDIT_ENTITY_LABEL,
  canViewAudit,
  isAuditAction,
  isAuditEntity,
  type AuditEntry,
} from '@/domain/audit';
import { ROLE_LABEL, type Role } from '@/domain/catalog';
import { getContainer, withSessionGuard } from '@/infrastructure/container';
import { formatDateTime } from '@/presentation/components/format';
import { PageHeader } from '@/presentation/components/page-header';

export const metadata: Metadata = { title: 'Bitácora de auditoría' };

const select =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none sm:w-auto';

const HIDDEN_FIELDS = new Set([
  'id',
  'clientId',
  'assetId',
  'performedById',
  'userId',
  'projectId',
  'movementId',
  'recordedAt',
  'createdAt',
  'updatedAt',
  'passwordHash',
  'tenantId',
  'version',
  'actorId',
  'responsibleId',
  'currentProjectId',
  'currentResponsibleId',
]);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

const FIELD_LABELS: Record<string, string> = {
  type: 'Tipo de movimiento',
  location: 'Ubicación',
  fromStatus: 'Estado anterior',
  toStatus: 'Estado nuevo',
  status: 'Estado',
  name: 'Nombre',
  code: 'Código',
  brand: 'Marca',
  serial: 'Serial',
  role: 'Rol',
  email: 'Correo',
  active: 'Activo',
  notes: 'Observaciones',
  description: 'Descripción',
  photos: 'Fotos',
  occurredAt: 'Fecha y hora',
  expectedReturnAt: 'Devolución pactada',
  lastMovementAt: 'Último movimiento',
  fromStatuses: 'Estados permitidos',
  requiresProject: 'Exige proyecto',
  requiresResponsible: 'Exige responsable',
  requiresPhotos: 'Exige fotos',
  system: 'Incluido en el sistema',
  address: 'Dirección',
  city: 'Ciudad',
  phone: 'Teléfono',
};

const MOVEMENT_TYPE_LABELS: Record<string, string> = {
  devolucion: 'Devolución',
  salida: 'Salida a obra',
  traslado: 'Traslado entre frentes',
  mantenimiento: 'Envío a mantenimiento',
  retorno: 'Retorno de mantenimiento',
  prestamo: 'Préstamo',
  baja: 'Baja',
  dano: 'Reporte de daño',
  perdida: 'Reporte de pérdida',
};

const STATUS_LABELS: Record<string, string> = {
  disponible: 'Disponible',
  en_uso: 'En obra',
  prestado: 'En obra / Prestado',
  mantenimiento: 'En mantenimiento',
  danado: 'Dañado',
  perdido: 'Perdido',
  baja: 'De baja',
};

const ASSET_TYPE_LABELS: Record<string, string> = {
  herramienta: 'Herramienta',
  equipo: 'Equipo',
  andamio: 'Andamio',
  componente: 'Componente',
};

function isHiddenField(field: string): boolean {
  return HIDDEN_FIELDS.has(field) || field.endsWith('Id');
}

function getFieldLabel(field: string, entityType: AuditEntry['entityType']): string {
  if (field === 'type' && entityType === 'asset') return 'Tipo de activo';
  return FIELD_LABELS[field] ?? field;
}

function formatEnumValue(field: string, raw: string, entityType: AuditEntry['entityType']): string {
  if (field === 'type') {
    if (entityType === 'asset') return ASSET_TYPE_LABELS[raw] ?? raw;
    return MOVEMENT_TYPE_LABELS[raw] ?? STATUS_LABELS[raw] ?? raw.replaceAll('_', ' ');
  }
  if (field === 'status' || field === 'fromStatus' || field === 'toStatus') {
    return STATUS_LABELS[raw] ?? raw.replaceAll('_', ' ');
  }
  if (field === 'role' && raw in ROLE_LABEL) {
    return ROLE_LABEL[raw as Role];
  }
  return raw;
}

function formatAuditValue(
  field: string,
  value: unknown,
  entityType: AuditEntry['entityType'],
): string {
  if (value === null || value === undefined || value === '') {
    return field === 'notes' ? 'Sin observaciones' : 'Sin dato';
  }
  if (typeof value === 'boolean') {
    return value ? 'Sí' : 'No';
  }
  if (field === 'photos' && Array.isArray(value)) {
    if (value.length === 0) return 'Sin fotos';
    return value.length === 1 ? '1 foto' : `${value.length} fotos`;
  }
  if (field === 'fromStatuses' && Array.isArray(value)) {
    if (value.length === 0) return 'Ninguno';
    return value
      .map((item) => (typeof item === 'string' ? (STATUS_LABELS[item] ?? item) : String(item)))
      .join(', ');
  }
  if (Array.isArray(value)) {
    return value.length === 0 ? 'Ninguno' : `${value.length} elemento(s)`;
  }
  if (typeof value === 'string') {
    if (
      field === 'occurredAt' ||
      field === 'expectedReturnAt' ||
      field === 'lastMovementAt' ||
      ISO_DATE_REGEX.test(value)
    ) {
      return formatDateTime(value);
    }
    if (UUID_REGEX.test(value)) {
      return 'Referencia interna';
    }
    return formatEnumValue(field, value, entityType);
  }
  if (typeof value === 'number') {
    return String(value);
  }
  return 'Detalle registrado';
}

interface HumanChange {
  field: string;
  label: string;
  before: string;
  after: string;
}

function getHumanChanges(entry: AuditEntry): HumanChange[] {
  const fields = entry.changedFields.filter((f) => !isHiddenField(f));
  const result: HumanChange[] = [];

  for (const field of fields) {
    const rawBefore = entry.before?.[field];
    const rawAfter = entry.after?.[field];
    if (
      (typeof rawBefore === 'string' && UUID_REGEX.test(rawBefore)) ||
      (typeof rawAfter === 'string' && UUID_REGEX.test(rawAfter))
    ) {
      continue;
    }
    result.push({
      field,
      label: getFieldLabel(field, entry.entityType),
      before: formatAuditValue(field, rawBefore, entry.entityType),
      after: formatAuditValue(field, rawAfter, entry.entityType),
    });
  }

  return result;
}

function getFriendlyEntitySubtitle(entry: AuditEntry): string | null {
  const snap = entry.after ?? entry.before ?? {};
  const pick = (k: string) =>
    typeof snap[k] === 'string' && snap[k] && !UUID_REGEX.test(snap[k] as string)
      ? (snap[k] as string)
      : undefined;

  if (entry.entityType === 'asset') {
    const code = pick('code');
    const name = pick('name');
    if (code && name) return `${code} · ${name}`;
    return code ?? name ?? 'Ver activo';
  }
  if (entry.entityType === 'movement') {
    const rawType = pick('type');
    const typeLabel = rawType ? formatEnumValue('type', rawType, 'movement') : undefined;
    const location = pick('location');
    if (typeLabel && location) return `${typeLabel} · ${location}`;
    return typeLabel ?? location ?? null;
  }
  if (entry.entityType === 'project') {
    const code = pick('code');
    const name = pick('name');
    if (code && name) return `${code} · ${name}`;
    return name ?? code ?? null;
  }
  if (entry.entityType === 'user') {
    return pick('name') ?? pick('email') ?? null;
  }
  if (entry.entityType === 'movement_type') {
    return pick('name') ?? null;
  }
  return null;
}

function buildHumanSummary(entry: AuditEntry, changes: HumanChange[]): string {
  const after = entry.after ?? {};
  const pick = (k: string) =>
    typeof after[k] === 'string' && after[k] ? (after[k] as string) : undefined;

  if (entry.entityType === 'movement' && !entry.before) {
    const rawType = pick('type');
    const typeLabel = rawType ? formatEnumValue('type', rawType, 'movement') : 'Movimiento';
    const location = pick('location');
    const fromStatus = pick('fromStatus');
    const toStatus = pick('toStatus');

    const head = location ? `${typeLabel} en ${location}` : typeLabel;
    if (fromStatus && toStatus) {
      const fromLabel = formatEnumValue('fromStatus', fromStatus, 'movement');
      const toLabel = formatEnumValue('toStatus', toStatus, 'movement');
      return `${head} · ${fromLabel} → ${toLabel}`;
    }
    return head;
  }

  if (entry.entityType === 'asset' && !entry.before) {
    const rawType = pick('type');
    const typeLabel = rawType ? formatEnumValue('type', rawType, 'asset') : 'Activo';
    const name = pick('name');
    const code = pick('code');
    const status = pick('status');
    const statusLabel = status ? formatEnumValue('status', status, 'asset') : undefined;

    const parts = [name ? `${typeLabel} «${name}»` : typeLabel];
    if (code) parts[0] = `${parts[0]} (${code})`;
    if (statusLabel) parts.push(statusLabel);
    return parts.join(' · ');
  }

  if (entry.before) {
    if (changes.length === 0) return 'Actualización registrada';
    const [only] = changes;
    if (changes.length === 1 && only) {
      return `${only.label}: ${only.before} → ${only.after}`;
    }
    const preview = changes
      .slice(0, 3)
      .map((c) => c.label)
      .join(', ');
    const extra = changes.length > 3 ? ` y ${changes.length - 3} más` : '';
    return `Actualizó ${preview}${extra}`;
  }

  const name = pick('name');
  if (entry.entityType === 'user' && name) {
    const role = pick('role');
    const roleLabel = role ? formatEnumValue('role', role, 'user') : undefined;
    return roleLabel ? `${name} · ${roleLabel}` : name;
  }
  if (name) {
    return `${AUDIT_ENTITY_LABEL[entry.entityType]} «${name}»`;
  }

  return changes.length > 0 ? `${changes.length} dato(s) registrado(s)` : 'Registro creado';
}

export default async function AuditPage({ searchParams }: PageProps<'/auditoria'>) {
  const params = await searchParams;
  const container = await getContainer();
  if (!canViewAudit(container.session.user.role)) redirect('/inventario');

  const filters = {
    action: isAuditAction(params.action) ? params.action : undefined,
    entityType: isAuditEntity(params.entityType) ? params.entityType : undefined,
    entityId: typeof params.entityId === 'string' && params.entityId ? params.entityId : undefined,
  };
  const log = await withSessionGuard(() =>
    getAuditLog(container, { ...filters, page: Number(params.page) || 1 }),
  );
  const pageHref = (n: number) =>
    `/auditoria?${new URLSearchParams({
      ...(Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) as Record<
        string,
        string
      >),
      page: String(n),
    })}`;

  return (
    <>
      <PageHeader
        title="Bitácora de auditoría"
        description={`Consulta quién hizo cada cambio en el sistema, cuándo ocurrió y qué datos se modificaron (${log.total} registros).`}
      />

      <form className="mb-5 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
        <select name="action" defaultValue={filters.action ?? ''} className={select}>
          <option value="">Todas las acciones</option>
          {AUDIT_ACTIONS.map((a) => (
            <option key={a} value={a}>
              {AUDIT_ACTION_LABEL[a]}
            </option>
          ))}
        </select>
        <select name="entityType" defaultValue={filters.entityType ?? ''} className={select}>
          <option value="">Todos los tipos de registro</option>
          {AUDIT_ENTITIES.map((e) => (
            <option key={e} value={e}>
              {AUDIT_ENTITY_LABEL[e]}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-2">
          <button className="flex-1 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-500 sm:flex-none">
            Filtrar
          </button>
          {(filters.action || filters.entityType || filters.entityId) && (
            <Link
              href="/auditoria"
              className="rounded-xl px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              Limpiar
            </Link>
          )}
        </div>
      </form>

      {/* Vista móvil en tarjetas */}
      <div className="space-y-3 md:hidden">
        {log.items.length === 0 && (
          <div className="rounded-2xl border border-slate-100 bg-white p-6 text-center text-sm text-slate-500 shadow-sm">
            No encontramos registros con los filtros seleccionados.
          </div>
        )}
        {log.items.map((entry) => {
          const changes = getHumanChanges(entry);
          const summary = buildHumanSummary(entry, changes);
          const entitySubtitle = getFriendlyEntitySubtitle(entry);
          return (
            <article
              key={entry.id}
              className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    {AUDIT_ACTION_LABEL[entry.action]}
                  </span>
                  <p className="mt-1.5 text-sm font-semibold text-slate-900">
                    {AUDIT_ENTITY_LABEL[entry.entityType]}
                    {entitySubtitle && (
                      <>
                        {' · '}
                        {entry.entityType === 'asset' ? (
                          <Link
                            className="font-medium text-blue-700 underline"
                            href={`/activos/${entry.entityId}`}
                          >
                            {entitySubtitle}
                          </Link>
                        ) : (
                          <span className="font-normal text-slate-600">{entitySubtitle}</span>
                        )}
                      </>
                    )}
                  </p>
                </div>
                <time className="text-xs text-slate-500">{formatDateTime(entry.occurredAt)}</time>
              </div>

              <p className="mt-2 text-xs text-slate-500">
                Realizado por <span className="font-medium text-slate-700">{entry.actorName}</span>{' '}
                ({ROLE_LABEL[entry.actorRole]})
              </p>

              <div className="mt-3 rounded-xl bg-slate-50 p-3">
                <p className="text-sm font-medium text-slate-800">{summary}</p>
                {changes.length > 0 && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs font-medium text-blue-700 hover:underline">
                      Ver detalle ({changes.length} {changes.length === 1 ? 'dato' : 'datos'})
                    </summary>
                    <dl className="mt-2 space-y-1.5 border-t border-slate-200/80 pt-2 text-xs">
                      {changes.map((c) => (
                        <div key={c.field} className="flex flex-col gap-0.5">
                          <dt className="font-medium text-slate-500">{c.label}</dt>
                          <dd className="text-slate-800">
                            {entry.before && (
                              <>
                                <span className="text-rose-700 line-through">{c.before}</span>
                                {' → '}
                              </>
                            )}
                            <span className="font-medium text-emerald-700">{c.after}</span>
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Vista escritorio en tabla */}
      <div className="hidden overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-sm md:block">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Fecha y hora</th>
              <th className="px-4 py-3">Quién lo hizo</th>
              <th className="px-4 py-3">Acción</th>
              <th className="px-4 py-3">Registro</th>
              <th className="px-4 py-3">Resumen del cambio</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {log.items.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  No encontramos registros con los filtros seleccionados.
                </td>
              </tr>
            )}
            {log.items.map((entry) => {
              const changes = getHumanChanges(entry);
              const summary = buildHumanSummary(entry, changes);
              const entitySubtitle = getFriendlyEntitySubtitle(entry);
              return (
                <tr key={entry.id} className="align-top hover:bg-slate-50/60">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                    {formatDateTime(entry.occurredAt)}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{entry.actorName}</p>
                    <p className="text-xs text-slate-500">{ROLE_LABEL[entry.actorRole]}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-800">
                    {AUDIT_ACTION_LABEL[entry.action]}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">
                      {AUDIT_ENTITY_LABEL[entry.entityType]}
                    </p>
                    {entitySubtitle &&
                      (entry.entityType === 'asset' ? (
                        <Link
                          className="text-xs font-medium text-blue-700 hover:underline"
                          href={`/activos/${entry.entityId}`}
                        >
                          {entitySubtitle}
                        </Link>
                      ) : (
                        <p className="text-xs text-slate-500">{entitySubtitle}</p>
                      ))}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{summary}</p>
                    {changes.length > 0 && (
                      <details className="mt-1.5">
                        <summary className="cursor-pointer text-xs font-medium text-blue-700 hover:underline">
                          Ver detalle ({changes.length} {changes.length === 1 ? 'dato' : 'datos'})
                        </summary>
                        <dl className="mt-2 space-y-1.5 rounded-xl bg-slate-50 p-3 text-xs">
                          {changes.map((c) => (
                            <div key={c.field} className="grid grid-cols-[9.5rem_1fr] gap-2">
                              <dt className="font-medium text-slate-500">{c.label}</dt>
                              <dd className="break-words text-slate-800">
                                {entry.before && (
                                  <>
                                    <span className="text-rose-700 line-through">{c.before}</span>
                                    {' → '}
                                  </>
                                )}
                                <span className="font-medium text-emerald-700">{c.after}</span>
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </details>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {log.pages > 1 && (
        <nav className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
          <span>
            Página {log.page} de {log.pages}
          </span>
          <div className="flex gap-2">
            {log.page > 1 && (
              <Link
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-medium hover:bg-slate-50"
                href={pageHref(log.page - 1)}
              >
                Anterior
              </Link>
            )}
            {log.page < log.pages && (
              <Link
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-medium hover:bg-slate-50"
                href={pageHref(log.page + 1)}
              >
                Siguiente
              </Link>
            )}
          </div>
        </nav>
      )}
    </>
  );
}
