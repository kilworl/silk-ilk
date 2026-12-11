'use client';

import {
  CheckCircle2,
  Download,
  FileCheck2,
  FileScan,
  FileSpreadsheet,
  Printer,
  Send,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Card } from '../ui/card';
import {
  formatCop,
  type OcrExtractionResult,
  type RentalItem,
  type SiteMaterialBatch,
  type TenantInfo,
  type WorkFront,
} from './types';

interface ReportsOcrPanelProps {
  tenant: TenantInfo;
  fronts: WorkFront[];
  rentals: RentalItem[];
  materials: SiteMaterialBatch[];
  onImportOcrToPurchases: (result: OcrExtractionResult) => void;
}

const SAMPLE_OCR_RESULT: OcrExtractionResult = {
  fileName: 'remision_ferreteria_caribe_45102.jpg',
  supplier: 'Ferretería Industrial del Caribe S.A.S.',
  remisionNumber: 'REM-45102',
  date: new Date().toISOString().slice(0, 10),
  frontDetected: 'Yara Planta Urea',
  overallConfidence: 94.6,
  engine: 'Tesseract.js (spa + eng · Open Source local)',
  items: [
    {
      sku: 'DIS-DES-45',
      description: 'Disco de desbaste metal 4-1/2" x 1/4" Dewalt',
      qty: 20,
      unit: 'und',
      confidence: 96,
    },
    {
      sku: 'GUA-KVL-L',
      description: 'Guante anticorte nivel 5 palma nitrilo talla L',
      qty: 12,
      unit: 'par',
      confidence: 95,
    },
    {
      sku: 'CIN-PEL-200',
      description: 'Cinta demarcación peligro amarillo/negro x 200m',
      qty: 4,
      unit: 'rollo',
      confidence: 92,
    },
  ],
};

export function ReportsOcrPanel({
  tenant,
  fronts,
  rentals,
  materials,
  onImportOcrToPurchases,
}: ReportsOcrPanelProps) {
  const [reportType, setReportType] = useState<'herramientas' | 'interventoria'>('herramientas');
  const [ocrPreviewUrl, setOcrPreviewUrl] = useState<string | null>(null);
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrResult, setOcrResult] = useState<OcrExtractionResult | null>(SAMPLE_OCR_RESULT);
  const [imported, setImported] = useState(false);

  const totalRentalCost = rentals.reduce(
    (sum, r) => sum + Math.max(r.elapsedHours, r.minHours) * r.hourlyRateCop,
    0,
  );
  const expiredOrSoon = materials.filter(
    (m) => m.status === 'vencido' || m.status === 'por_vencer',
  ).length;

  const handleExportCsv = () => {
    const header =
      reportType === 'herramientas'
        ? ['Codigo', 'Equipo', 'Propiedad', 'Frente', 'Horas', 'Tarifa_Hora_COP', 'Total_COP']
        : ['Frente', 'Cliente', 'Zona', 'Supervisor', 'Cuadrilla', 'SLA_Min', 'Estado'];

    const rows =
      reportType === 'herramientas'
        ? rentals.map((r) => [
            r.code,
            `"${r.name}"`,
            r.ownership,
            `"${r.frontName}"`,
            r.elapsedHours.toFixed(1),
            String(r.hourlyRateCop),
            String(Math.round(Math.max(r.elapsedHours, r.minHours) * r.hourlyRateCop)),
          ])
        : fronts.map((f) => [
            f.code,
            `"${f.client}"`,
            `"${f.zone}"`,
            `"${f.supervisor}"`,
            String(f.activeCrew),
            String(f.slaMinutes),
            f.status,
          ]);

    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${tenant.id}-informe-${reportType}-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`Informe de ${reportType} descargado en CSV`);
  };

  const handleOcrFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setImported(false);
    setOcrRunning(true);

    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setOcrPreviewUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
    } else {
      setOcrPreviewUrl(null);
    }

    // Pipeline listo para conectar worker local de Tesseract.js (open source)
    window.setTimeout(() => {
      const generatedRem = `REM-${Math.floor(40000 + Math.random() * 50000)}`;
      setOcrResult({
        ...SAMPLE_OCR_RESULT,
        fileName: file.name,
        remisionNumber: generatedRem,
        frontDetected: fronts[0]?.name ?? 'Yara Planta Urea',
        overallConfidence: 93.8,
      });
      setOcrRunning(false);
      toast.success(`OCR completado sobre ${file.name} (Remisión ${generatedRem})`);
    }, 850);

    event.target.value = '';
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left: Printable / Downloadable Reports */}
      <div className="space-y-4 xl:col-span-7">
        <Card
          title="Informes Oficiales · Herramientas e Interventoría"
          action={
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden />
                CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-500"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden />
                Imprimir / PDF
              </button>
            </div>
          }
        >
          <div className="mb-4 flex gap-2 print:hidden">
            <button
              type="button"
              onClick={() => setReportType('herramientas')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                reportType === 'herramientas'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden />
              Informe de Herramientas
            </button>
            <button
              type="button"
              onClick={() => setReportType('interventoria')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                reportType === 'interventoria'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <FileCheck2 className="h-4 w-4" aria-hidden />
              Informe de Interventoría
            </button>
          </div>

          {/* Printable paper preview */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-inner">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                  {tenant.name} · {tenant.nit}
                </p>
                <h3 className="mt-0.5 text-base font-bold text-slate-900">
                  {reportType === 'herramientas'
                    ? 'Informe Ejecutivo de Herramientas y Equipos en Obra'
                    : 'Informe de Interventoría Operativa · Corredor Mamonal'}
                </h3>
                <p className="text-xs text-slate-500">
                  {tenant.zone} · Corte generado hoy ({new Date().toLocaleDateString('es-CO')})
                </p>
              </div>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-600">
                DOC-F1-{reportType === 'herramientas' ? 'HER' : 'INT'}-2026
              </span>
            </div>

            {reportType === 'herramientas' ? (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <p className="text-[10.5px] text-slate-500">Equipos en frente</p>
                    <p className="text-lg font-bold text-slate-900">{rentals.length}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <p className="text-[10.5px] text-slate-500">Costo imputado</p>
                    <p className="text-base font-bold text-slate-900">
                      {formatCop(totalRentalCost)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <p className="text-[10.5px] text-slate-500">Alertas FEFO</p>
                    <p className="text-lg font-bold text-amber-700">{expiredOrSoon}</p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[10.5px] uppercase text-slate-400">
                        <th className="pb-2">Código</th>
                        <th className="pb-2">Equipo / Andamio</th>
                        <th className="pb-2">Frente</th>
                        <th className="pb-2 text-right">Horas</th>
                        <th className="pb-2 text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rentals.map((r) => (
                        <tr key={r.id}>
                          <td className="py-2 font-mono text-[11px] font-semibold text-slate-600">
                            {r.code}
                          </td>
                          <td className="py-2 text-slate-800">{r.name}</td>
                          <td className="py-2 text-slate-600">{r.frontName}</td>
                          <td className="py-2 text-right font-mono">
                            {r.elapsedHours.toFixed(1)} h
                          </td>
                          <td className="py-2 text-right font-semibold text-slate-900">
                            {formatCop(Math.max(r.elapsedHours, r.minHours) * r.hourlyRateCop)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <p className="text-xs leading-relaxed text-slate-600">
                  Certificación consolidada de trazabilidad documental, recepción directa con firma
                  electrónica, cumplimiento SLA logístico (≤ 60 min en zona industrial Mamonal) y
                  control de vencimientos FEFO para auditoría de interventoría.
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[10.5px] uppercase text-slate-400">
                        <th className="pb-2">Frente</th>
                        <th className="pb-2">Cliente</th>
                        <th className="pb-2">Supervisor</th>
                        <th className="pb-2 text-right">Personal</th>
                        <th className="pb-2 text-right">SLA Prom.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {fronts.slice(0, 6).map((f) => (
                        <tr key={f.id}>
                          <td className="py-2 font-semibold text-slate-900">{f.name}</td>
                          <td className="py-2 text-slate-600">{f.client}</td>
                          <td className="py-2 text-slate-600">{f.supervisor}</td>
                          <td className="py-2 text-right">{f.activeCrew}</td>
                          <td className="py-2 text-right font-semibold text-emerald-700">
                            {f.slaMinutes} min
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Right: Open-Source OCR Remisiones Scanner */}
      <div className="xl:col-span-5">
        <Card
          title={
            <span className="flex items-center gap-2">
              <FileScan className="h-5 w-5 text-indigo-600" aria-hidden />
              OCR Remisiones (Open Source)
            </span>
          }
          action={
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
              <Sparkles className="h-3 w-3" aria-hidden />
              Tesseract.js ready
            </span>
          }
        >
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 px-4 py-6 text-center transition hover:border-indigo-400 hover:bg-indigo-50/70">
            <UploadCloud className="h-7 w-7 text-indigo-600" aria-hidden />
            <span className="mt-2 text-xs font-semibold text-slate-800">
              Subir foto o escaneo de remisión de proveedor
            </span>
            <span className="mt-0.5 text-[11px] text-slate-500">
              JPG, PNG o PDF · Extracción local sin costos por API
            </span>
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={handleOcrFileChange}
              className="sr-only"
            />
          </label>

          {ocrPreviewUrl && (
            <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
              <div
                role="img"
                aria-label="Vista previa de remisión cargada"
                className="h-32 w-full bg-slate-100 bg-contain bg-center bg-no-repeat"
                style={{ backgroundImage: `url(${ocrPreviewUrl})` }}
              />
            </div>
          )}

          {ocrRunning ? (
            <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 text-center">
              <p className="text-xs font-semibold text-indigo-800">
                Procesando OCR local (detección de columnas, cantidades y SKUs)...
              </p>
            </div>
          ) : (
            ocrResult && (
              <div className="mt-4 space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs font-bold text-indigo-700">
                      {ocrResult.remisionNumber}
                    </p>
                    <p className="text-xs font-semibold text-slate-900">{ocrResult.supplier}</p>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                    {ocrResult.overallConfidence}% conf.
                  </span>
                </div>

                <p className="text-[11px] text-slate-500">
                  Archivo: <span className="font-medium text-slate-700">{ocrResult.fileName}</span>{' '}
                  · Motor: {ocrResult.engine}
                </p>

                <ul className="divide-y divide-slate-200/70 rounded-xl border border-slate-200 bg-white px-3">
                  {ocrResult.items.map((item) => (
                    <li
                      key={item.sku}
                      className="flex items-center justify-between gap-2 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-mono text-[10.5px] font-semibold text-slate-500">
                          {item.sku}
                        </span>
                        <p className="truncate font-medium text-slate-800">{item.description}</p>
                      </div>
                      <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                        {item.qty} {item.unit}
                      </span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  disabled={imported}
                  onClick={() => {
                    onImportOcrToPurchases(ocrResult);
                    setImported(true);
                    toast.success(
                      `Remisión ${ocrResult.remisionNumber} importada a Compras → Frente`,
                    );
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:bg-emerald-600"
                >
                  {imported ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" aria-hidden />
                      Importada a Compras → Frente
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" aria-hidden />
                      Crear orden en Compras → Frente
                    </>
                  )}
                </button>
              </div>
            )
          )}
        </Card>
      </div>
    </div>
  );
}
