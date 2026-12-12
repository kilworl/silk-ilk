import { Check, Flag, MapPinned, PackageCheck, Truck } from 'lucide-react';
import type { ComponentType } from 'react';
import { isDeliveredStatus, type LiveTrackingDispatch } from './live-tracking-types';

const STAGES: ReadonlyArray<{
  label: string;
  short: string;
  Icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}> = [
  { label: 'Check-in carga', short: 'Check-in', Icon: PackageCheck },
  { label: 'En ruta GPS', short: 'En ruta', Icon: Truck },
  { label: 'Llegando', short: 'Llegando', Icon: MapPinned },
  { label: 'Entregado', short: 'Entregado', Icon: Flag },
];

/** Returns the 0-based index of the current stage (3 = delivered). */
export function getDispatchStageIndex(
  dispatch: Pick<LiveTrackingDispatch, 'status' | 'checkedInAt'>,
): number {
  const s = dispatch.status.toLowerCase();
  if (isDeliveredStatus(s)) return 3;
  if (s === 'llegando' || s === 'arriving') return 2;
  if (s === 'pendiente_checkin' || s === 'programado' || s === 'pendiente') {
    return dispatch.checkedInAt ? 1 : 0;
  }
  return 1;
}

export function DispatchStageBar({
  dispatch,
  compact = false,
}: {
  dispatch: Pick<LiveTrackingDispatch, 'status' | 'checkedInAt'>;
  compact?: boolean;
}) {
  const current = getDispatchStageIndex(dispatch);
  const delivered = current === 3;

  return (
    <ol className="flex w-full items-start" aria-label="Etapas del despacho">
      {STAGES.map((stage, idx) => {
        const done = idx < current || (delivered && idx === 3);
        const active = idx === current && !delivered;
        const Icon = stage.Icon;
        return (
          <li key={stage.label} className="flex min-w-0 flex-1 flex-col items-center text-center">
            <div className="flex w-full items-center">
              <span
                className={`h-0.5 flex-1 ${idx === 0 ? 'invisible' : done || active ? 'bg-emerald-400' : 'bg-slate-200'}`}
              />
              <span
                aria-current={active ? 'step' : undefined}
                className={`flex shrink-0 items-center justify-center rounded-full ${
                  compact ? 'h-6 w-6' : 'h-9 w-9'
                } ${
                  done
                    ? 'bg-emerald-500 text-white'
                    : active
                      ? 'bg-blue-600 text-white ring-4 ring-blue-100'
                      : 'bg-slate-100 text-slate-400'
                }`}
              >
                {done ? (
                  <Check className={compact ? 'h-3 w-3' : 'h-4 w-4'} aria-hidden />
                ) : (
                  <Icon className={compact ? 'h-3 w-3' : 'h-4 w-4'} aria-hidden />
                )}
              </span>
              <span
                className={`h-0.5 flex-1 ${idx === STAGES.length - 1 ? 'invisible' : done ? 'bg-emerald-400' : 'bg-slate-200'}`}
              />
            </div>
            <span
              className={`mt-1 w-full truncate px-0.5 ${compact ? 'text-[9.5px]' : 'text-[11px]'} font-semibold ${
                active ? 'text-blue-700' : done ? 'text-emerald-700' : 'text-slate-400'
              }`}
            >
              {compact ? stage.short : stage.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
