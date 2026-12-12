'use client';

import { useAutoAnimate } from '@formkit/auto-animate/react';
import { Copy, Eye, Info, MapPin, User as UserIcon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { Drawer } from 'vaul';
import type { InventoryRow } from '@/application/use-cases/get-inventory';
import { ASSET_STATUS_TONE, ASSET_TYPE_LABEL, type AssetStatus } from '@/domain/asset';
import { TONE_STYLE, ui } from '../theme/tokens';
import { formatDateTime } from './format';
import { ScaffoldBadge, ScaffoldIcon, isScaffoldAsset } from './ui/scaffold-icon';

const rowIsScaffold = (row: InventoryRow): boolean =>
  isScaffoldAsset({ code: row.code, type: String(row.type), name: row.name });

const FRIENDLY_STATUS_LABEL: Record<AssetStatus, string> = {
  disponible: 'Disponible',
  en_uso: 'En obra',
  prestado: 'Prestado',
  mantenimiento: 'En mantenimiento',
  danado: 'Dañado',
  perdido: 'Perdido',
  baja: 'De baja',
};

function StatusPill({ status, size = 'md' }: { status: AssetStatus; size?: 'sm' | 'md' }) {
  const sizeClass = size === 'md' ? 'px-3 py-1 text-xs' : 'px-2.5 py-0.5 text-xs';
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full font-semibold ring-1 ring-inset ${sizeClass} ${TONE_STYLE[ASSET_STATUS_TONE[status]]}`}
    >
      {FRIENDLY_STATUS_LABEL[status]}
    </span>
  );
}

export function InventoryTable({ rows }: { rows: InventoryRow[] }) {
  const [tableBodyRef] = useAutoAnimate();
  const [mobileListRef] = useAutoAnimate();
  const [preview, setPreview] = useState<InventoryRow | null>(null);

  if (rows.length === 0) {
    return (
      <div className={`${ui.card} p-10 text-center text-sm text-slate-500`}>
        No encontramos herramientas ni equipos con esos filtros. Intenta limpiar la búsqueda.
      </div>
    );
  }

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`Código ${code} copiado`);
    } catch {
      toast.error('No se pudo copiar el código');
    }
  };

  return (
    <>
      {/* Vista móvil con tarjetas apiladas, estados claros y botón directo de 1 toque */}
      <div ref={mobileListRef} className="flex flex-col gap-3 md:hidden">
        {rows.map((row) => (
          <article key={row.id} className={`${ui.card} flex flex-col gap-3 p-4`}>
            <div className="flex items-start gap-3">
              {row.qrSvg ? (
                <div
                  className="qr-fit h-14 w-14 shrink-0 rounded-xl border border-slate-100 bg-white p-1"
                  aria-label={`QR de ${row.code}`}
                  dangerouslySetInnerHTML={{ __html: row.qrSvg }}
                />
              ) : (
                <div className="h-14 w-14 shrink-0 rounded-xl bg-slate-100" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => copyCode(row.code)}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2 py-0.5 font-mono text-xs font-semibold text-blue-700 active:scale-95"
                  >
                    {row.code}
                    <Copy className="h-3 w-3" aria-hidden />
                  </button>
                  <StatusPill status={row.status} />
                </div>
                {rowIsScaffold(row) && <ScaffoldBadge className="mt-1.5" />}
                <h3 className="mt-1.5 text-base font-semibold leading-snug text-slate-900">
                  {row.name}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {ASSET_TYPE_LABEL[row.type]}
                  {row.brand ? ` · ${row.brand}` : ''}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-1.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
                <span className="truncate">
                  {row.projectName ?? row.location ?? 'Sin frente de obra asignado'}
                  {row.projectName && row.location ? ` · ${row.location}` : ''}
                </span>
              </div>
              {row.responsibleName && (
                <div className="flex items-center gap-2">
                  <UserIcon className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
                  <span className="truncate">A cargo de {row.responsibleName}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Link
                href={`/activos/${row.id}`}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-500 active:scale-[0.98]"
              >
                <Eye className="h-4 w-4" aria-hidden />
                Ver ficha
              </Link>
              <button
                type="button"
                onClick={() => setPreview(row)}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 active:scale-[0.98]"
                aria-label={`Vista rápida de ${row.name}`}
              >
                <Info className="h-4 w-4" aria-hidden />
                Resumen
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Bottom Sheet Vaul para vista rápida en móvil */}
      <Drawer.Root open={!!preview} onOpenChange={(open) => !open && setPreview(null)}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[2px]" />
          <Drawer.Content className="pb-safe fixed inset-x-0 bottom-0 z-50 flex flex-col rounded-t-3xl bg-white px-5 pt-3 shadow-2xl outline-none">
            <div className="mx-auto mb-4 h-1.5 w-12 shrink-0 rounded-full bg-slate-200" />
            {preview && (
              <div className="space-y-4 pb-3">
                <div className="flex items-start gap-3.5">
                  {preview.qrSvg && (
                    <div
                      className="qr-fit h-16 w-16 shrink-0 rounded-2xl border border-slate-100 bg-white p-1.5 shadow-sm"
                      dangerouslySetInnerHTML={{ __html: preview.qrSvg }}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => copyCode(preview.code)}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2 py-0.5 font-mono text-xs font-semibold text-blue-700 active:scale-95"
                      >
                        {preview.code}
                        <Copy className="h-3 w-3" aria-hidden />
                      </button>
                      <StatusPill status={preview.status} />
                    </div>
                    {rowIsScaffold(preview) && <ScaffoldBadge className="mt-1.5" />}
                    <Drawer.Title className="mt-1 text-base font-semibold text-slate-900">
                      {preview.name}
                    </Drawer.Title>
                    <p className="text-xs text-slate-500">
                      {ASSET_TYPE_LABEL[preview.type]}
                      {preview.brand ? ` · ${preview.brand}` : ''}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 rounded-2xl bg-slate-50 p-3 text-xs">
                  <div className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
                    <div className="min-w-0">
                      <p className="text-slate-400">Ubicación / Obra</p>
                      <p className="truncate font-medium text-slate-700">
                        {preview.projectName ?? preview.location ?? 'Sin asignar'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <UserIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
                    <div className="min-w-0">
                      <p className="text-slate-400">Responsable</p>
                      <p className="truncate font-medium text-slate-700">
                        {preview.responsibleName ?? 'Sin asignar'}
                      </p>
                    </div>
                  </div>
                </div>

                <Link
                  href={`/activos/${preview.id}`}
                  onClick={() => setPreview(null)}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-blue-600/20 transition active:scale-[0.98]"
                >
                  <Eye className="h-4 w-4" aria-hidden />
                  Ver ficha completa
                </Link>
              </div>
            )}
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>

      {/* Tabla completa en escritorio con AutoAnimate */}
      <div className={`${ui.card} hidden overflow-x-auto md:block`}>
        <table className="min-w-full text-sm">
          <thead className="text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
            <tr className="border-b border-slate-100">
              <th className="px-5 py-4">QR</th>
              <th className="px-4 py-4">Código</th>
              <th className="px-4 py-4">Herramienta / Equipo</th>
              <th className="px-4 py-4">Tipo</th>
              <th className="px-4 py-4">Estado</th>
              <th className="px-4 py-4">Frente de obra / Ubicación</th>
              <th className="px-4 py-4">Responsable</th>
              <th className="px-4 py-4">Último movimiento</th>
              <th className="px-5 py-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody ref={tableBodyRef} className="divide-y divide-slate-50">
            {rows.map((row) => (
              <tr key={row.id} className="transition-colors hover:bg-blue-50/40">
                <td className="px-5 py-3">
                  {row.qrSvg ? (
                    <div
                      className="qr-fit h-11 w-11 rounded-lg border border-slate-100 bg-white p-0.5"
                      aria-label={`QR de ${row.code}`}
                      dangerouslySetInnerHTML={{ __html: row.qrSvg }}
                    />
                  ) : (
                    <div className="h-11 w-11 rounded-lg bg-slate-100" />
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">
                  <Link
                    href={`/activos/${row.id}`}
                    className="font-semibold text-blue-700 hover:underline"
                  >
                    {row.code}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <p className="flex items-center gap-1.5 font-medium text-slate-900">
                    {rowIsScaffold(row) && (
                      <ScaffoldIcon size={18} className="shrink-0 text-amber-700" title="Andamio" />
                    )}
                    {row.name}
                  </p>
                  <p className="text-xs text-slate-500">{row.brand ?? '—'}</p>
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {rowIsScaffold(row) ? <ScaffoldBadge /> : ASSET_TYPE_LABEL[row.type]}
                </td>
                <td className="px-4 py-3">
                  <StatusPill status={row.status} size="sm" />
                </td>
                <td className="px-4 py-3 text-slate-700">
                  <p>{row.location ?? '—'}</p>
                  {row.projectName && <p className="text-xs text-slate-500">{row.projectName}</p>}
                </td>
                <td className="px-4 py-3 text-slate-700">{row.responsibleName ?? '—'}</td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                  {formatDateTime(row.lastMovementAt)}
                </td>
                <td className="px-5 py-3 text-right">
                  <Link
                    href={`/activos/${row.id}`}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                  >
                    <Eye className="h-4 w-4" aria-hidden /> Ver ficha
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
