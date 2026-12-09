import Link from 'next/link';
import { AUDIT_ACTION_LABEL, describeEntity, type AuditEntry } from '@/domain/audit';
import { Card } from './ui/card';
import { formatDateTime } from './format';
import { RoleBadge } from './role-pill';

/** Panel lateral con las últimas operaciones de la bitácora (solo administrador). */
export function AuditPanel({ entries }: { entries: AuditEntry[] }) {
  return (
    <Card
      title="Bitácora de auditoría"
      action={
        <Link href="/auditoria" className="text-sm font-medium text-blue-600 hover:underline">
          Ver todo
        </Link>
      }
    >
      {entries.length === 0 ? (
        <p className="text-sm text-slate-500">Aún no hay operaciones registradas.</p>
      ) : (
        <ol className="space-y-3">
          {entries.map((e) => (
            <li key={e.id} className="rounded-xl border border-slate-100 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-sm font-medium text-slate-800">{e.actorName}</p>
                <RoleBadge role={e.actorRole} />
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {AUDIT_ACTION_LABEL[e.action]}{' '}
                <span className="font-mono text-xs text-slate-500">{describeEntity(e)}</span>
              </p>
              <time className="text-xs text-slate-400">{formatDateTime(e.occurredAt)}</time>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
