export function ExportLinks({ hrefBase }: { hrefBase: string }) {
  const join = (format: string) =>
    `${hrefBase}${hrefBase.includes('?') ? '&' : '?'}format=${format}`;
  return (
    <div className="flex gap-2 print:hidden">
      <a
        href={join('xlsx')}
        className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-white"
      >
        Excel
      </a>
      <a
        href={join('pdf')}
        className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-white"
      >
        PDF
      </a>
    </div>
  );
}
