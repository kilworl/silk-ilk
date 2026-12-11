'use client';

import {
  CalendarClock,
  CheckCircle2,
  DollarSign,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  Loader2,
  PlusCircle,
  RefreshCw,
  TrendingUp,
  Users,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import type { Role } from '@/domain/catalog';
import { Card } from '../ui/card';
import {
  createPhase1Item,
  fetchPhase1List,
  INITIAL_PROJECT_DOCS,
  normalizeDocument,
  normalizeDocumentList,
  normalizeSingleRecord,
  type ProjectDocStatus,
  type ProjectDocType,
  type ProjectDocumentRecord,
} from './phase1-api';
import { formatCop, type TenantId, type WorkFront } from './types';

interface ProjectDocsPanelProps {
  tenantId: TenantId;
  userRole: Role;
  userName?: string;
  fronts: WorkFront[];
  selectedFrontId: string;
}

const DOC_TYPE_META: Record<ProjectDocType, { label: string; badge: string; icon: LucideIcon }> = {
  cotizacion: {
    label: 'Cotización',
    badge: 'bg-sky-50 text-sky-700 ring-sky-600/20',
    icon: FileSpreadsheet,
  },
  contrato: {
    label: 'Contrato',
    badge: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
    icon: FileCheck2,
  },
  acta: {
    label: 'Acta',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    icon: FileText,
  },
  reunion: {
    label: 'Reunión',
    badge: 'bg-amber-50 text-amber-800 ring-amber-600/20',
    icon: Users,
  },
};

const DOC_STATUS_META: Record<ProjectDocStatus, { label: string; badge: string }> = {
  vigente: { label: 'Vigente', badge: 'bg-blue-50 text-blue-700' },
  aprobado: { label: 'Aprobado', badge: 'bg-emerald-50 text-emerald-700' },
  en_revision: { label: 'En revisión', badge: 'bg-amber-50 text-amber-800' },
  cerrado: { label: 'Cerrado', badge: 'bg-slate-200 text-slate-700' },
};

export function ProjectDocsPanel({
  tenantId,
  userRole,
  userName,
  fronts,
  selectedFrontId,
}: ProjectDocsPanelProps) {
  const canWrite = userRole !== 'cliente';

  const [docs, setDocs] = useState<ProjectDocumentRecord[]>(() =>
    INITIAL_PROJECT_DOCS.filter((d) => d.tenantId === tenantId),
  );
  const [apiState, setApiState] = useState<'loading' | 'live' | 'offline'>('loading');
  const [typeFilter, setTypeFilter] = useState<'todos' | ProjectDocType>('todos');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Create form state
  const [docType, setDocType] = useState<ProjectDocType>('acta');
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [frontId, setFrontId] = useState(fronts[0]?.id ?? 'f-yara');
  const [clientName, setClientName] = useState(fronts[0]?.client ?? '');
  const [ownerName, setOwnerName] = useState(userName ?? 'Director de Obra');
  const [budgetCop, setBudgetCop] = useState('180000000');
  const [spentCop, setSpentCop] = useState('72000000');
  const [progressPct, setProgressPct] = useState('42');
  const [plannedDays, setPlannedDays] = useState('60');
  const [elapsedDays, setElapsedDays] = useState('25');
  const [fileRef, setFileRef] = useState('');
  const [notes, setNotes] = useState('');

  const effectiveFront =
    fronts.find((f) => f.id === frontId) ??
    fronts.find((f) => f.id === selectedFrontId) ??
    fronts[0];
  const effectiveFrontId = effectiveFront?.id ?? frontId;
  const effectiveClientName = clientName || effectiveFront?.client || '';

  const loadDocuments = useCallback(
    async (silent = false) => {
      setApiState('loading');
      const result = await fetchPhase1List('documents', tenantId, normalizeDocumentList);
      if (result.ok) {
        setDocs(result.data);
        setApiState('live');
      } else {
        setDocs(INITIAL_PROJECT_DOCS.filter((d) => d.tenantId === tenantId));
        setApiState('offline');
        if (!silent) {
          toast.warning('API de documentos no disponible; mostrando respaldo local.');
        }
      }
    },
    [tenantId],
  );

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (!cancelled) {
        void loadDocuments(true);
      }
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [loadDocuments]);

  const filteredDocs = useMemo(() => {
    return docs.filter((d) => {
      if (selectedFrontId !== 'todos' && d.frontId !== selectedFrontId) return false;
      if (typeFilter !== 'todos' && d.docType !== typeFilter) return false;
      return true;
    });
  }, [docs, selectedFrontId, typeFilter]);

  const projection = useMemo(() => {
    const scope =
      selectedFrontId === 'todos' ? docs : docs.filter((d) => d.frontId === selectedFrontId);
    const totalBudget = scope.reduce((acc, d) => acc + d.budgetCop, 0);
    const totalSpent = scope.reduce((acc, d) => acc + d.spentCop, 0);
    const totalPlannedDays = scope.reduce((acc, d) => acc + d.plannedDays, 0);
    const totalElapsedDays = scope.reduce((acc, d) => acc + d.elapsedDays, 0);
    const avgProgress =
      scope.length > 0
        ? Math.round(scope.reduce((acc, d) => acc + d.progressPct, 0) / scope.length)
        : 0;

    const timePct =
      totalPlannedDays > 0
        ? Math.min(100, Math.round((totalElapsedDays / totalPlannedDays) * 100))
        : 0;
    const costPct =
      totalBudget > 0 ? Math.min(100, Math.round((totalSpent / totalBudget) * 100)) : 0;
    const costRatio = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;
    const timeRatio =
      totalPlannedDays > 0 ? Math.round((totalElapsedDays / totalPlannedDays) * 100) : 0;

    return {
      count: scope.length,
      totalBudget,
      totalSpent,
      totalPlannedDays,
      totalElapsedDays,
      avgProgress,
      timePct,
      costPct,
      costRatio,
      timeRatio,
    };
  }, [docs, selectedFrontId]);

  const handleCreateDocument = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canWrite) return;
    if (!title.trim()) {
      toast.error('Ingresa un título para el documento de proyecto.');
      return;
    }

    const targetFront = fronts.find((f) => f.id === effectiveFrontId) ?? fronts[0];
    const generatedCode =
      code.trim() ||
      `${docType.slice(0, 3).toUpperCase()}-${tenantId.toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

    const payload = {
      tenantId,
      docType,
      category: docType,
      code: generatedCode,
      title: title.trim(),
      frontId: targetFront?.id ?? effectiveFrontId,
      frontName: targetFront?.name ?? 'Frente Mamonal',
      clientName: effectiveClientName.trim() || targetFront?.client || 'Cliente Mamonal',
      ownerName: ownerName.trim() || userName || 'Director de Obra',
      documentDate: new Date().toISOString().slice(0, 10),
      budgetCop: Math.max(0, Number(budgetCop) || 0),
      spentCop: Math.max(0, Number(spentCop) || 0),
      progressPct: Math.min(100, Math.max(0, Number(progressPct) || 0)),
      plannedDays: Math.max(1, Number(plannedDays) || 30),
      elapsedDays: Math.max(0, Number(elapsedDays) || 0),
      status: 'vigente' as const,
      fileRef: fileRef.trim() || undefined,
      notes: notes.trim(),
    };

    setSubmitting(true);
    const res = await createPhase1Item('documents', payload);
    setSubmitting(false);

    if (res.ok) {
      const created =
        normalizeSingleRecord(
          res.payload,
          ['document', 'item', 'data'],
          normalizeDocument,
          tenantId,
        ) ?? normalizeDocument({ ...payload, id: `doc-${Date.now()}` }, tenantId);
      setDocs((prev) => [created, ...prev]);
      setApiState('live');
      toast.success(`Registro ${created.code} guardado en Neon Postgres.`);
    } else {
      const localRecord = normalizeDocument(
        { ...payload, id: `doc-local-${Date.now()}` },
        tenantId,
      );
      setDocs((prev) => [localRecord, ...prev]);
      toast.warning(`API no disponible (${res.error}). Guardado temporalmente en vista local.`);
    }

    setCode('');
    setTitle('');
    setFileRef('');
    setNotes('');
    setShowCreateForm(false);
  };

  return (
    <div className="space-y-5">
      {/* Proyección de obra: Tiempo, Costo y Avance */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-blue-200/80 bg-gradient-to-br from-blue-50/80 to-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-blue-800">
              Proyección de tiempo
            </span>
            <CalendarClock className="h-4 w-4 text-blue-600" aria-hidden />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {projection.totalElapsedDays}{' '}
            <span className="text-sm font-medium text-slate-500">
              / {projection.totalPlannedDays} días
            </span>
          </p>
          <div className="mt-2.5">
            <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
              <span>Transcurrido vs planeado</span>
              <span
                className={`font-semibold ${
                  projection.timeRatio > 100 ? 'text-rose-600' : 'text-blue-700'
                }`}
              >
                {projection.timeRatio}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
              <div
                className={`h-full rounded-full transition-all ${
                  projection.timeRatio > 100
                    ? 'bg-rose-500'
                    : projection.timeRatio >= 85
                      ? 'bg-amber-500'
                      : 'bg-blue-600'
                }`}
                style={{ width: `${projection.timePct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/80 to-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-amber-800">
              Proyección de costo
            </span>
            <DollarSign className="h-4 w-4 text-amber-600" aria-hidden />
          </div>
          <p className="mt-2 text-xl font-bold tracking-tight text-slate-900">
            {formatCop(projection.totalSpent)}
          </p>
          <p className="text-[11px] text-slate-500">
            Presupuesto:{' '}
            <strong className="text-slate-700">{formatCop(projection.totalBudget)}</strong>
          </p>
          <div className="mt-2">
            <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
              <span>Ejecutado vs presupuesto</span>
              <span
                className={`font-semibold ${
                  projection.costRatio > 95 ? 'text-rose-600' : 'text-amber-700'
                }`}
              >
                {projection.costRatio}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
              <div
                className={`h-full rounded-full transition-all ${
                  projection.costRatio > 100
                    ? 'bg-rose-500'
                    : projection.costRatio >= 85
                      ? 'bg-amber-500'
                      : 'bg-emerald-600'
                }`}
                style={{ width: `${projection.costPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/80 to-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
              Avance físico de obra
            </span>
            <TrendingUp className="h-4 w-4 text-emerald-600" aria-hidden />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {projection.avgProgress}%
          </p>
          <p className="text-[11px] text-slate-500">
            Promedio consolidado sobre {projection.count}{' '}
            {projection.count === 1 ? 'expediente' : 'expedientes'}
          </p>
          <div className="mt-2">
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all"
                style={{ width: `${projection.avgProgress}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Dossier Card */}
      <Card
        title={
          <span className="flex items-center gap-2">
            <FolderKanban className="h-5 w-5 text-blue-600" aria-hidden />
            Proyectos, Contratos, Actas y Minutas
          </span>
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            {apiState === 'live' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-600/15">
                <CheckCircle2 className="h-3 w-3" aria-hidden />
                Neon Live
              </span>
            )}
            {apiState === 'offline' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-600/20">
                <WifiOff className="h-3 w-3" aria-hidden />
                Respaldo local
              </span>
            )}
            <button
              type="button"
              onClick={() => void loadDocuments(false)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
              aria-label="Actualizar documentos"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${apiState === 'loading' ? 'animate-spin' : ''}`}
                aria-hidden
              />
              Sincronizar
            </button>
            {canWrite ? (
              <button
                type="button"
                onClick={() => setShowCreateForm((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-500"
              >
                <PlusCircle className="h-3.5 w-3.5" aria-hidden />
                {showCreateForm ? 'Cerrar formulario' : 'Nuevo expediente'}
              </button>
            ) : (
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                Solo lectura · Cliente
              </span>
            )}
          </div>
        }
      >
        {/* Create Dossier Form */}
        {showCreateForm && canWrite && (
          <form
            onSubmit={handleCreateDocument}
            className="mb-5 rounded-2xl border border-blue-200/80 bg-blue-50/40 p-4"
          >
            <h3 className="text-sm font-semibold text-slate-900">
              Registrar cotización, contrato, acta o reunión
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Tipo de documento
                </label>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value as ProjectDocType)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
                >
                  <option value="cotizacion">Cotización</option>
                  <option value="contrato">Contrato</option>
                  <option value="acta">Acta de avance / corte</option>
                  <option value="reunion">Minuta de reunión</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Código (opcional)
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Ej. ACT-YARA-2026-05"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Título del documento *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej. Acta de avance parcial #5 — Montaje tubería"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Frente / Obra
                </label>
                <select
                  value={effectiveFrontId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setFrontId(nextId);
                    const matched = fronts.find((f) => f.id === nextId);
                    if (matched) setClientName(matched.client);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                >
                  {fronts.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Cliente
                </label>
                <input
                  type="text"
                  value={effectiveClientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Responsable
                </label>
                <input
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Archivo / Referencia PDF
                </label>
                <input
                  type="text"
                  value={fileRef}
                  onChange={(e) => setFileRef(e.target.value)}
                  placeholder="ACTA-05-FIRMADA.pdf"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Presupuesto (COP)
                </label>
                <input
                  type="number"
                  min={0}
                  value={budgetCop}
                  onChange={(e) => setBudgetCop(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Costo ejecutado (COP)
                </label>
                <input
                  type="number"
                  min={0}
                  value={spentCop}
                  onChange={(e) => setSpentCop(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  % Avance físico (0-100)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={progressPct}
                  onChange={(e) => setProgressPct(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Días plan
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={plannedDays}
                    onChange={(e) => setPlannedDays(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Días reales
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={elapsedDays}
                    onChange={(e) => setElapsedDays(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="sm:col-span-2 lg:col-span-4">
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Acuerdos, alcance u observaciones
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Resumen de compromisos, adicionales o hitos de facturación..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-500 disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
                Guardar expediente
              </button>
            </div>
          </form>
        )}

        {/* Filter pills */}
        <div className="mb-4 flex flex-wrap items-center gap-1.5">
          {(
            [
              ['todos', 'Todos'],
              ['cotizacion', 'Cotizaciones'],
              ['contrato', 'Contratos'],
              ['acta', 'Actas'],
              ['reunion', 'Reuniones'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setTypeFilter(val)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                typeFilter === val
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Document list */}
        {filteredDocs.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            No hay expedientes registrados para este frente y tipo de documento.
          </p>
        ) : (
          <div className="space-y-3">
            {filteredDocs.map((doc) => {
              const typeMeta = DOC_TYPE_META[doc.docType];
              const statusMeta = DOC_STATUS_META[doc.status];
              const TypeIcon = typeMeta.icon;
              const timePct = Math.min(
                100,
                Math.round((doc.elapsedDays / Math.max(1, doc.plannedDays)) * 100),
              );
              const costPct =
                doc.budgetCop > 0
                  ? Math.min(100, Math.round((doc.spentCop / doc.budgetCop) * 100))
                  : 0;
              const costRawPct =
                doc.budgetCop > 0 ? Math.round((doc.spentCop / doc.budgetCop) * 100) : 0;

              return (
                <div
                  key={doc.id}
                  className="rounded-2xl border border-slate-200/80 bg-slate-50/40 p-4 transition hover:bg-white"
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-500">
                          {doc.code}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${typeMeta.badge}`}
                        >
                          <TypeIcon className="h-3 w-3" aria-hidden />
                          {typeMeta.label}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusMeta.badge}`}
                        >
                          {statusMeta.label}
                        </span>
                        {doc.fileRef && (
                          <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[10.5px] text-slate-500 ring-1 ring-slate-200">
                            {doc.fileRef}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-1.5 text-sm font-semibold text-slate-900">{doc.title}</h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Frente: <strong className="text-slate-700">{doc.frontName}</strong> ·
                        Cliente: {doc.clientName} · Responsable: {doc.ownerName} · Fecha:{' '}
                        {doc.documentDate}
                      </p>
                      {doc.notes && <p className="mt-1.5 text-xs text-slate-600">{doc.notes}</p>}
                    </div>

                    <div className="shrink-0 text-left lg:text-right">
                      <p className="text-[11px] text-slate-500">Presupuesto</p>
                      <p className="text-base font-bold text-slate-900">
                        {formatCop(doc.budgetCop)}
                      </p>
                      <p className="text-xs text-slate-500">
                        Ejecutado:{' '}
                        <strong className={costRawPct > 100 ? 'text-rose-600' : 'text-slate-700'}>
                          {formatCop(doc.spentCop)}
                        </strong>
                      </p>
                    </div>
                  </div>

                  {/* Per-document Proyección bars */}
                  <div className="mt-3.5 grid grid-cols-1 gap-3 border-t border-slate-200/70 pt-3 sm:grid-cols-3">
                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
                        <span>
                          Tiempo ({doc.elapsedDays}/{doc.plannedDays} d)
                        </span>
                        <span className="font-semibold text-slate-700">{timePct}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full ${
                            doc.elapsedDays > doc.plannedDays ? 'bg-rose-500' : 'bg-blue-600'
                          }`}
                          style={{ width: `${timePct}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
                        <span>Costo ejecutado</span>
                        <span
                          className={`font-semibold ${
                            costRawPct > 100 ? 'text-rose-600' : 'text-slate-700'
                          }`}
                        >
                          {costRawPct}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full ${
                            costRawPct > 100
                              ? 'bg-rose-500'
                              : costRawPct >= 85
                                ? 'bg-amber-500'
                                : 'bg-amber-600'
                          }`}
                          style={{ width: `${costPct}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
                        <span>Avance físico</span>
                        <span className="font-semibold text-emerald-700">{doc.progressPct}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-emerald-600"
                          style={{ width: `${doc.progressPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
