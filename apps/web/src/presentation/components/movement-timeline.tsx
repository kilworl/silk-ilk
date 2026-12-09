import type { TimelineEntry } from '@/application/use-cases/get-asset-detail';
import { movementCategory } from '@/domain/movement';
import { CATEGORY_STYLE } from '../theme/tokens';
import { Badge } from './badge';
import { formatDateTime } from './format';
import { MovementChip } from './movement-chip';

export function MovementTimeline({ entries }: { entries: TimelineEntry[] }) {
  if (entries.length === 0) {
    return <p className="text-sm text-slate-500">Este activo aún no tiene movimientos.</p>;
  }
  return (
    <ol className="relative ml-1.5 border-l-2 border-slate-100">
      {entries.map((entry) => {
        const category = movementCategory(entry.type);
        return (
          <li key={entry.id} className="mb-6 ml-5">
            <span
              className={`absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full ring-4 ring-white ${CATEGORY_STYLE[category].solid}`}
            />
            <div className="flex flex-wrap items-center gap-2">
              <MovementChip category={category} label={entry.label} />
              {entry.offline && <Badge tone="neutral">Sincronizado offline</Badge>}
              <time className="text-xs text-slate-500">{formatDateTime(entry.occurredAt)}</time>
            </div>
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
                    className="text-blue-700 hover:underline"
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
              <p className="mt-2 rounded-lg bg-slate-50 p-2 text-sm text-slate-700">
                {entry.notes}
              </p>
            )}
            {entry.photos.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {entry.photos.map((p) => (
                  <a key={p.id} href={p.url} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.thumbUrl}
                      alt="Evidencia"
                      className="h-16 w-16 rounded-lg border border-slate-200 object-cover"
                    />
                  </a>
                ))}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
