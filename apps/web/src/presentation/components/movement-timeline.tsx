import type { TimelineEntry } from '@/application/use-cases/get-asset-detail';
import { Badge } from './badge';
import { formatDateTime } from './format';

export function MovementTimeline({ entries }: { entries: TimelineEntry[] }) {
  if (entries.length === 0) {
    return <p className="text-sm text-slate-500">Este activo aún no tiene movimientos.</p>;
  }
  return (
    <ol className="relative border-l border-slate-200">
      {entries.map((entry) => (
        <li key={entry.id} className="mb-6 ml-4">
          <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full border border-white bg-sky-600" />
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-slate-900">{entry.label}</p>
            {entry.offline && <Badge tone="neutral">Sincronizado offline</Badge>}
          </div>
          <time className="text-xs text-slate-500">{formatDateTime(entry.occurredAt)}</time>
          <dl className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 text-sm text-slate-600 sm:grid-cols-2">
            {entry.project && (
              <div>
                Proyecto: <span className="text-slate-900">{entry.project}</span>
              </div>
            )}
            {entry.responsible && (
              <div>
                Responsable: <span className="text-slate-900">{entry.responsible}</span>
              </div>
            )}
            {entry.location && (
              <div>
                Ubicación: <span className="text-slate-900">{entry.location}</span>
              </div>
            )}
            <div>
              Registró: <span className="text-slate-900">{entry.performedBy}</span>
            </div>
            {entry.coordinates && (
              <div>
                GPS:{' '}
                <a
                  className="text-sky-700 hover:underline"
                  href={`https://www.openstreetmap.org/?mlat=${entry.coordinates.lat}&mlon=${entry.coordinates.lng}#map=18/${entry.coordinates.lat}/${entry.coordinates.lng}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {entry.coordinates.lat.toFixed(5)}, {entry.coordinates.lng.toFixed(5)}
                </a>
              </div>
            )}
          </dl>
          {entry.notes && (
            <p className="mt-2 rounded bg-slate-50 p-2 text-sm text-slate-700">{entry.notes}</p>
          )}
        </li>
      ))}
    </ol>
  );
}
