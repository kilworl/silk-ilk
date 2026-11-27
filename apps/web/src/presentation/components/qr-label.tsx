import type { QrLabel as QrLabelModel } from '@/application/use-cases/build-qr-labels';

/** Etiqueta imprimible de 50 × 30 mm aprox. El SVG lo genera el servidor (sin datos de usuario). */
export function QrLabel({ label }: { label: QrLabelModel }) {
  return (
    <div className="flex break-inside-avoid items-center gap-3 rounded-md border border-slate-300 bg-white p-3">
      <div className="h-24 w-24 shrink-0" dangerouslySetInnerHTML={{ __html: label.svg }} />
      <div className="min-w-0">
        <p className="font-mono text-base font-bold tracking-wider text-slate-900">{label.code}</p>
        <p className="truncate text-sm text-slate-800">{label.title}</p>
        <p className="truncate text-xs text-slate-500">{label.subtitle}</p>
        <p className="mt-1 text-[10px] uppercase tracking-widest text-slate-400">
          ILK Ingeniería · SILK
        </p>
      </div>
    </div>
  );
}
