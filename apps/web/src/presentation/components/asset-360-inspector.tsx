'use client';

import { Camera, MapPinPlus, Pause, Play, Rotate3d, Trash2, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';
import {
  DEFECT_SEVERITY_COLOR,
  DEFECT_SEVERITY_LABEL,
  type AssetInspection360View,
  type DefectPin,
  type DefectSeverity,
} from '@/domain/inspection-360';
import { updateInspection360PinsAction } from '../actions/inspection-360-actions';
import { ui } from '../theme/tokens';
import { Capture360Wizard } from './capture-360-wizard';
import { formatDateTime } from './format';

export function Asset360Inspector({
  assetId,
  assetName,
  currentUserName,
  canEdit,
  initialInspection,
}: {
  assetId: string;
  assetName: string;
  currentUserName: string;
  canEdit: boolean;
  initialInspection: AssetInspection360View | null;
}) {
  const [inspection, setInspection] = useState<AssetInspection360View | null>(initialInspection);
  const [frameIdx, setFrameIdx] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [autoSpin, setAutoSpin] = useState(false);
  const [pinMode, setPinMode] = useState(false);
  const [draftPin, setDraftPin] = useState<{ x: number; y: number } | null>(null);
  const [draftNote, setDraftNote] = useState('');
  const [draftSeverity, setDraftSeverity] = useState<DefectSeverity>('medio');
  const [activePinId, setActivePinId] = useState<string | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [savingPin, startSavingPin] = useTransition();

  const dragStartX = useRef<number | null>(null);
  const movedDuringDrag = useRef(false);

  const frames = inspection?.frames ?? [];
  const pins = inspection?.pins ?? [];
  const safeIdx = frames.length > 0 ? frameIdx % frames.length : 0;
  const currentFrame = frames[safeIdx];
  const framePins = pins.filter((p) => p.frameIndex === safeIdx);

  useEffect(() => {
    if (!autoSpin || frames.length < 2) return;
    const id = setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % frames.length);
    }, 180);
    return () => clearInterval(id);
  }, [autoSpin, frames.length]);

  const persistPins = (nextPins: DefectPin[], successMsg: string) => {
    startSavingPin(async () => {
      const res = await updateInspection360PinsAction(assetId, nextPins);
      if (!res.ok || !res.inspection) {
        toast.error(res.error ?? 'No se pudieron guardar los pines.');
        return;
      }
      setInspection(res.inspection);
      toast.success(successMsg);
    });
  };

  const handleSaveDraftPin = () => {
    if (!draftPin || !draftNote.trim()) {
      toast.error('Escribe una descripción corta del defecto o marca.');
      return;
    }
    const newPin: DefectPin = {
      id: `pin-${Date.now().toString(36)}`,
      frameIndex: safeIdx,
      x: Number(draftPin.x.toFixed(4)),
      y: Number(draftPin.y.toFixed(4)),
      severity: draftSeverity,
      note: draftNote.trim(),
      createdByName: currentUserName,
      createdAt: new Date().toISOString(),
    };
    const nextPins = [...pins, newPin];
    setDraftPin(null);
    setDraftNote('');
    setPinMode(false);
    setActivePinId(newPin.id);
    persistPins(nextPins, 'Defecto registrado en este ángulo');
  };

  const handleDeletePin = (pinId: string) => {
    const nextPins = pins.filter((p) => p.id !== pinId);
    if (activePinId === pinId) setActivePinId(null);
    persistPins(nextPins, 'Marcador eliminado');
  };

  const handleSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!pinMode || !canEdit || movedDuringDrag.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0.02, Math.min(0.98, (e.clientY - rect.top) / rect.height));
    setDraftPin({ x, y });
    setActivePinId(null);
  };

  return (
    <section className={`${ui.card} mt-6 overflow-hidden print:hidden`}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Rotate3d className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Inspección Visual 360° y Defectos
            </h2>
            <p className="text-xs text-slate-500">
              {inspection
                ? `${frames.length} ángulos reales · ${pins.length} ${pins.length === 1 ? 'defecto marcado' : 'defectos marcados'} · por ${inspection.capturedByName} (${formatDateTime(inspection.capturedAt)})`
                : 'Registra una vuelta 360° real del equipo para inspeccionar golpes, marcas y seriales.'}
            </p>
          </div>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setWizardOpen(true)}
            className={`${ui.primary} text-xs font-semibold active:scale-[0.98]`}
          >
            <Camera className="h-4 w-4" aria-hidden />
            {inspection ? 'Actualizar captura 360°' : 'Iniciar captura 360° guiada'}
          </button>
        )}
      </header>

      {!inspection || frames.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <Rotate3d className="h-7 w-7" aria-hidden />
          </span>
          <div className="max-w-md">
            <p className="text-sm font-semibold text-slate-800">
              Este activo todavía no tiene inspección 360°
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Toma una vuelta rápida guiada desde el celular o sube un video de 6 segundos. En la
              web podrás girar el equipo 360°, hacer zoom HD y marcar defectos reales sin IA.
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => setWizardOpen(true)}
              className={`${ui.secondary} mt-1 text-xs font-semibold`}
            >
              <Camera className="h-4 w-4 text-blue-600" aria-hidden />
              Abrir asistente guiado 360°
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-3">
          {/* Visor 360° interactivo */}
          <div className="space-y-3 lg:col-span-2">
            <div
              onPointerDown={(e) => {
                if (pinMode) return;
                setAutoSpin(false);
                dragStartX.current = e.clientX;
                movedDuringDrag.current = false;
              }}
              onPointerMove={(e) => {
                if (dragStartX.current === null || pinMode) return;
                const dx = e.clientX - dragStartX.current;
                if (Math.abs(dx) >= 16) {
                  movedDuringDrag.current = true;
                  const step = dx > 0 ? 1 : -1;
                  setFrameIdx((prev) => (prev + step + frames.length) % frames.length);
                  dragStartX.current = e.clientX;
                }
              }}
              onPointerUp={() => {
                dragStartX.current = null;
              }}
              onPointerLeave={() => {
                dragStartX.current = null;
              }}
              onClick={handleSurfaceClick}
              className={`relative aspect-[16/10] w-full select-none overflow-hidden rounded-2xl bg-slate-950 ${
                pinMode
                  ? 'cursor-crosshair ring-2 ring-rose-500'
                  : 'cursor-grab active:cursor-grabbing'
              }`}
            >
              {currentFrame && (
                <img
                  src={currentFrame.url}
                  alt={`${assetName} ángulo ${currentFrame.angleDeg}°`}
                  draggable={false}
                  style={{ transform: `scale(${zoom})` }}
                  className="h-full w-full object-contain transition-transform duration-150"
                />
              )}

              {/* Pines de defectos en el ángulo actual */}
              {framePins.map((pin, idx) => (
                <button
                  key={pin.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActivePinId((prev) => (prev === pin.id ? null : pin.id));
                  }}
                  style={{ left: `${pin.x * 100}%`, top: `${pin.y * 100}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold shadow-lg ring-4 transition hover:scale-110 ${DEFECT_SEVERITY_COLOR[pin.severity]}`}
                  title={pin.note}
                >
                  {idx + 1}
                </button>
              ))}

              {/* Pin borrador */}
              {draftPin && (
                <span
                  style={{ left: `${draftPin.x * 100}%`, top: `${draftPin.y * 100}%` }}
                  className="pointer-events-none absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-full bg-rose-600 ring-4 ring-white"
                />
              )}

              {/* Badges superiores */}
              <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                <span className="rounded-full bg-slate-950/75 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md">
                  {currentFrame?.angleDeg ?? 0}° · Vista {safeIdx + 1}/{frames.length}
                </span>
                <span className="rounded-full bg-slate-950/70 px-2.5 py-1 text-[11px] font-medium text-slate-200 backdrop-blur-md">
                  {pinMode ? 'Toca el defecto para marcarlo' : 'Arrastra para girar 360°'}
                </span>
              </div>
            </div>

            {/* Controles de giro, zoom y marcado */}
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="range"
                min={0}
                max={Math.max(0, frames.length - 1)}
                value={safeIdx}
                onChange={(e) => {
                  setAutoSpin(false);
                  setFrameIdx(Number(e.target.value));
                }}
                className="min-w-[140px] flex-1 accent-blue-600"
                aria-label="Ángulo de rotación 360°"
              />
              <button
                type="button"
                onClick={() => setAutoSpin((v) => !v)}
                className={`${ui.secondary} px-3 py-1.5 text-xs`}
              >
                {autoSpin ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {autoSpin ? 'Pausar' : 'Girar'}
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => (z >= 2.5 ? 1 : Number((z + 0.75).toFixed(2))))}
                className={`${ui.secondary} px-3 py-1.5 text-xs`}
              >
                {zoom > 1 ? (
                  <ZoomOut className="h-3.5 w-3.5" />
                ) : (
                  <ZoomIn className="h-3.5 w-3.5" />
                )}
                {zoom}×
              </button>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setAutoSpin(false);
                    setDraftPin(null);
                    setPinMode((v) => !v);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    pinMode
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <MapPinPlus className="h-3.5 w-3.5" />
                  {pinMode ? 'Cancelar pin' : 'Marcar defecto'}
                </button>
              )}
            </div>

            {/* Formulario inline para guardar el pin recién tocado */}
            {draftPin && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4">
                <p className="text-xs font-semibold text-rose-900">
                  Nuevo defecto en ángulo {currentFrame?.angleDeg ?? 0}°
                </p>
                <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                  <select
                    value={draftSeverity}
                    onChange={(e) => setDraftSeverity(e.target.value as DefectSeverity)}
                    className={`${ui.input} sm:w-44`}
                  >
                    <option value="bajo">Leve / estético</option>
                    <option value="medio">Desgaste / revisar</option>
                    <option value="alto">Crítico / daño</option>
                  </select>
                  <input
                    type="text"
                    value={draftNote}
                    onChange={(e) => setDraftNote(e.target.value)}
                    placeholder="Ej. Golpe en carcasa, cable pelado, falta pasador…"
                    maxLength={240}
                    className={`${ui.input} flex-1`}
                  />
                  <button
                    type="button"
                    disabled={savingPin}
                    onClick={handleSaveDraftPin}
                    className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-60"
                  >
                    {savingPin ? 'Guardando…' : 'Guardar pin'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Panel lateral: lista de defectos y marcas registradas */}
          <div className="flex flex-col rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Defectos y marcas ({pins.length})
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Haz clic en un registro para girar automáticamente al ángulo exacto.
            </p>
            {pins.length === 0 ? (
              <p className="mt-6 text-center text-xs text-slate-400">
                Sin defectos marcados. Usa &ldquo;Marcar defecto&rdquo; para señalar rayones, golpes
                o piezas faltantes.
              </p>
            ) : (
              <ul className="mt-3 space-y-2 overflow-y-auto">
                {pins.map((pin) => {
                  const isSelected = activePinId === pin.id || pin.frameIndex === safeIdx;
                  const angle = frames[pin.frameIndex]?.angleDeg ?? 0;
                  return (
                    <li
                      key={pin.id}
                      onClick={() => {
                        setAutoSpin(false);
                        setFrameIdx(pin.frameIndex);
                        setActivePinId(pin.id);
                      }}
                      className={`cursor-pointer rounded-xl border p-3 text-xs transition ${
                        isSelected
                          ? 'border-blue-300 bg-white shadow-sm'
                          : 'border-slate-200/70 bg-white/70 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${DEFECT_SEVERITY_COLOR[pin.severity]}`}
                        >
                          {DEFECT_SEVERITY_LABEL[pin.severity]} · {angle}°
                        </span>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeletePin(pin.id);
                            }}
                            className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            aria-label="Eliminar defecto"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="mt-1.5 font-medium text-slate-800">{pin.note}</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {pin.createdByName} · {formatDateTime(pin.createdAt)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      <Capture360Wizard
        assetId={assetId}
        assetName={assetName}
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        onSaved={(saved) => {
          setInspection(saved);
          setFrameIdx(0);
          setZoom(1);
        }}
      />
    </section>
  );
}
