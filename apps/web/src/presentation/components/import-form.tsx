'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { IMPORT_COLUMN_LABEL, groupErrorsByRow } from '@/domain/inventory-import';
import { importInventoryAction, type ImportFormState } from '../actions/import-actions';

export function ImportForm() {
  const [state, action, pending] = useActionState<ImportFormState, FormData>(
    importInventoryAction,
    {},
  );
  const report = state.report;
  const grouped = report ? groupErrorsByRow(report.errors) : [];

  return (
    <div className="space-y-6">
      <form
        action={action}
        className="space-y-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
      >
        <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
          <li>
            Descarga la{' '}
            <a className="font-medium text-blue-700 underline" href="/api/import/plantilla">
              plantilla de inventario (.xlsx)
            </a>{' '}
            y llena una fila por activo (Tipo y Nombre son obligatorios).
          </li>
          <li>Súbela y pulsa «Validar» para ver los errores por fila sin guardar nada.</li>
          <li>Cuando no haya errores, pulsa «Importar». El código QR se asigna solo.</li>
        </ol>
        <input
          type="file"
          name="file"
          required
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="block w-full text-sm file:mr-4 file:rounded-md file:border-0 file:bg-slate-900 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white"
        />
        {state.message && <p className="text-sm text-rose-700">{state.message}</p>}
        <div className="flex flex-wrap gap-2">
          <button
            name="mode"
            value="validate"
            disabled={pending}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-60"
          >
            {pending ? 'Procesando…' : 'Validar'}
          </button>
          <button
            name="mode"
            value="commit"
            disabled={pending}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-60"
          >
            Importar
          </button>
        </div>
      </form>

      {report && (
        <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold">
            {report.errors.length
              ? `El archivo tiene errores en ${grouped.length} fila(s): no se cargó nada`
              : report.dryRun
                ? `Archivo válido: ${report.validRows} activo(s) listos para importar`
                : `Se importaron ${report.created.length} activo(s)`}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {report.totalRows} fila(s) con datos · {report.validRows} válida(s)
          </p>

          {grouped.length > 0 && (
            <table className="mt-4 min-w-full divide-y divide-slate-200 text-sm">
              <thead className="text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Fila</th>
                  <th className="py-2 pr-4">Columna</th>
                  <th className="py-2">Problema</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {grouped.flatMap(([row, errors]) =>
                  errors.map((e, i) => (
                    <tr key={`${row}-${i}`} className="align-top">
                      <td className="py-2 pr-4 font-mono">{i === 0 ? row : ''}</td>
                      <td className="py-2 pr-4">
                        {e.column ? IMPORT_COLUMN_LABEL[e.column] : '—'}
                      </td>
                      <td className="py-2 text-rose-700">{e.message}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          )}

          {report.created.length > 0 && (
            <>
              <ul className="mt-4 grid grid-cols-1 gap-1 text-sm md:grid-cols-2">
                {report.created.map((c) => (
                  <li key={c.id}>
                    <Link className="font-mono text-blue-700 underline" href={`/activos/${c.id}`}>
                      {c.code}
                    </Link>{' '}
                    {c.name}
                  </li>
                ))}
              </ul>
              <Link
                href={`/etiquetas?ids=${report.created
                  .slice(0, 100)
                  .map((c) => c.id)
                  .join(',')}`}
                className="mt-4 inline-block rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white"
              >
                Imprimir etiquetas QR de lo importado
              </Link>
            </>
          )}
        </section>
      )}
    </div>
  );
}
