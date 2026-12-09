import { Eye } from 'lucide-react';
import Link from 'next/link';
import type { InventoryRow } from '@/application/use-cases/get-inventory';
import { ASSET_TYPE_LABEL } from '@/domain/asset';
import { formatDateTime } from './format';
import { StatusBadge } from './status-badge';
import { ui } from '../theme/tokens';

export function InventoryTable({ rows }: { rows: InventoryRow[] }) {
  if (rows.length === 0) {
    return (
      <div className={`${ui.card} p-10 text-center text-sm text-slate-500`}>
        No hay activos que coincidan con los filtros.
      </div>
    );
  }
  return (
    <div className={`${ui.card} overflow-x-auto`}>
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
        <tbody className="divide-y divide-slate-50">
          {rows.map((row) => (
            <tr key={row.id} className="hover:bg-blue-50/30">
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
  );
}
