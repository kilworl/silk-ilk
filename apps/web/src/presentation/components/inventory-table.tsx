'use client';

import { useAutoAnimate } from '@formkit/auto-animate/react';
import { ChevronRight, Copy, Eye, MapPin, User as UserIcon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { Drawer } from 'vaul';
import type { InventoryRow } from '@/application/use-cases/get-inventory';
import { ASSET_TYPE_LABEL } from '@/domain/asset';
import { ui } from '../theme/tokens';
import { formatDateTime } from './format';
import { StatusBadge } from './status-badge';

export function InventoryTable({ rows }: { rows: InventoryRow[] }) {
  const [tableBodyRef] = useAutoAnimate();
  const [mobileListRef] = useAutoAnimate();
  const [preview, setPreview] = useState<InventoryRow | null>(null);

  if (rows.length === 0) {
    return (
      <div className={`${ui.card} p-10 text-center text-sm text-slate-500`}>
        No hay activos que coincidan con los filtros.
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
      {/* Vista móvil nativa con tarjetas táctiles + AutoAnimate + Vaul Quick-View */}
      <div ref={mobileListRef} className="flex flex-col gap-2.5 md:hidden">
        {rows.map((row) => (
          <button
            key={row.id}
            type="button"
            onClick={() => setPreview(row)}
            className={`${ui.card} flex w-full items-center gap-3 p-3.5 text-left transition active:scale-[0.985]`}
          >
            {row.qrSvg ? (
              <div
                className="qr-fit h-12 w-12 shrink-0 rounded-xl border border-slate-100 bg-white p-1"
                aria-label={`QR de ${row.code}`}
                dangerouslySetInnerHTML={{ __html: row.qrSvg }}
              />
            ) : (
              <div className="h-12 w-12 shrink-0 rounded-xl bg-slate-100" />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-blue-700">{row.code}</span>
                <StatusBadge status={row.status} />
              </div>
              <p className="mt-0.5 truncate text-sm font-semibold text-slate-900">{row.name}</p>
              <p className="mt-0.5 truncate text-xs text-slate-500">
                {row.location ?? 'Sin ubicación'}
                {row.projectName ? ` · ${row.projectName}` : ''}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" aria-hidden />
          </button>
        ))}
      </div>

      {/* Bottom Sheet Vaul para vista rápida de activo en móvil */}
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
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => copyCode(preview.code)}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2 py-0.5 font-mono text-xs font-semibold text-blue-700 active:scale-95"
                      >
                        {preview.code}
                        <Copy className="h-3 w-3" aria-hidden />
                      </button>
                      <StatusBadge status={preview.status} />
                    </div>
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
                      <p className="text-slate-400">Ubicación</p>
                      <p className="truncate font-medium text-slate-700">
                        {preview.location ?? '—'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <UserIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
                    <div className="min-w-0">
                      <p className="text-slate-400">Responsable</p>
                      <p className="truncate font-medium text-slate-700">
                        {preview.responsibleName ?? '—'}
                      </p>
                    </div>
                  </div>
                </div>

                <Link
                  href={`/activos/${preview.id}`}
                  onClick={() => setPreview(null)}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-blue-600/20 transition active:scale-[0.98]"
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
              <th className="px-4 py-4">Activo</th>
              <th className="px-4 py-4">Tipo</th>
              <th className="px-4 py-4">Estado</th>
              <th className="px-4 py-4">Ubicación / proyecto</th>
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
                  <p className="font-medium text-slate-900">{row.name}</p>
                  <p className="text-xs text-slate-500">{row.brand ?? '—'}</p>
                </td>
                <td className="px-4 py-3 text-slate-700">{ASSET_TYPE_LABEL[row.type]}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={row.status} />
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
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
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
