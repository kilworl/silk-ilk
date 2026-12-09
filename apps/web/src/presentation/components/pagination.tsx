import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';

/** Paginación numerada; `href(n)` arma la URL conservando los filtros. */
export function Pagination({
  page,
  pages,
  href,
  total,
  noun,
}: {
  page: number;
  pages: number;
  href: (n: number) => string;
  total: number;
  noun: string;
}) {
  const start = Math.max(1, Math.min(page - 2, pages - 4));
  const numbers = Array.from({ length: Math.min(5, pages) }, (_, i) => start + i);
  const base = 'flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm';
  return (
    <nav
      className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500"
      aria-label="Paginación"
    >
      <span>
        {total.toLocaleString('es-CO')} {noun} · página {page} de {pages}
      </span>
      {pages > 1 && (
        <div className="flex items-center gap-1">
          {page > 1 ? (
            <Link href={href(page - 1)} className={`${base} hover:bg-white`} aria-label="Anterior">
              <ChevronLeft className="h-4 w-4" />
            </Link>
          ) : null}
          {numbers.map((n) => (
            <Link
              key={n}
              href={href(n)}
              aria-current={n === page ? 'page' : undefined}
              className={`${base} ${n === page ? 'bg-blue-600 font-semibold text-white' : 'hover:bg-white'}`}
            >
              {n}
            </Link>
          ))}
          {page < pages ? (
            <Link href={href(page + 1)} className={`${base} hover:bg-white`} aria-label="Siguiente">
              <ChevronRight className="h-4 w-4" />
            </Link>
          ) : null}
        </div>
      )}
    </nav>
  );
}
