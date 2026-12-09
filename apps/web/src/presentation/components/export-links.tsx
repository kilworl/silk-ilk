import { FileSpreadsheet, FileText } from 'lucide-react';
import { ui } from '../theme/tokens';

export function ExportLinks({ hrefBase }: { hrefBase: string }) {
  const join = (format: string) =>
    `${hrefBase}${hrefBase.includes('?') ? '&' : '?'}format=${format}`;
  return (
    <div className="flex gap-2 print:hidden">
      <a href={join('xlsx')} className={ui.secondary}>
        <FileSpreadsheet className="h-4 w-4 text-emerald-600" aria-hidden /> Exportar Excel
      </a>
      <a href={join('pdf')} className={ui.secondary}>
        <FileText className="h-4 w-4 text-rose-600" aria-hidden /> PDF
      </a>
    </div>
  );
}
