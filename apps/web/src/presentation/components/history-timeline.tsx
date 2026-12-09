import Link from 'next/link';
import { Camera, MapPin, WifiOff } from 'lucide-react';
import type { HistoryEntry } from '@/application/use-cases/get-movement-history';
import { formatDateTime } from './format';
import { MovementChip, MovementIcon } from './movement-chip';

/** Línea de tiempo vertical del historial global (todos los activos). */
export function HistoryTimeline({ entries }: { entries: HistoryEntry[] }) {
  if (entries.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
        No hay movimientos con esos filtros.
      </p>
    );
  }
  return (
    <ol className="relative space-y-4 before:absolute before:bottom-2 before:left-5 before:top-2 before:w-px before:bg-slate-200">
      {entries.map((e) => (
        <li key={e.id} className="relative flex gap-4">
          <div className="relative z-10 rounded-xl bg-white">
            <MovementIcon category={e.category} />
          </div>
          <div className="min-w-0 flex-1 rounded-xl border border-slate-100 bg-white p-3 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <MovementChip category={e.category} label={e.label} />
              <Link
                href={`/activos/${e.assetId}`}
                className="font-mono text-xs font-semibold text-blue-700 hover:underline"
              >
                {e.assetCode}
              </Link>
              <span className="truncate text-sm text-slate-700">{e.assetName}</span>
              <time className="ml-auto text-xs text-slate-400">{formatDateTime(e.occurredAt)}</time>
            </div>
            <p className="mt-1.5 text-sm text-slate-600">
              Registró <span className="font-medium text-slate-800">{e.performedBy}</span>
              {e.responsible && (
                <>
                  {' '}
                  · Responsable <span className="font-medium text-slate-800">{e.responsible}</span>
                </>
              )}
              {e.project && (
                <>
                  {' '}
                  · Proyecto <span className="font-medium text-slate-800">{e.project}</span>
                </>
              )}
            </p>
            <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-500">
              {e.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" aria-hidden /> {e.location}
                </span>
              )}
              {e.photos > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Camera className="h-3.5 w-3.5" aria-hidden /> {e.photos} evidencia(s)
                </span>
              )}
              {e.offline && (
                <span className="inline-flex items-center gap-1 text-amber-700">
                  <WifiOff className="h-3.5 w-3.5" aria-hidden /> Sincronizado offline
                </span>
              )}
            </div>
            {e.notes && (
              <p className="mt-2 rounded-lg bg-slate-50 p-2 text-sm text-slate-600">{e.notes}</p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
