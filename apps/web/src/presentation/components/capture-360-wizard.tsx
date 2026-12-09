'use client';

import {
  Camera,
  CheckCircle2,
  Film,
  Images,
  RotateCcw,
  RotateCw,
  Sparkles,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Drawer } from 'vaul';
import type { AssetInspection360View } from '@/domain/inspection-360';
import { saveInspection360Action } from '../actions/inspection-360-actions';
import { presignUploadAction } from '../actions/movement-actions';

interface CapturedFrame {
  blob: Blob;
  previewUrl: string;
  angleDeg: number;
}

const TARGET_COUNT = 12;
const ANGLE_LABELS = [
  'Frente (0°)',
  'Frente-Der (30°)',
  'Diagonal Der (60°)',
  'Lado Der (90°)',
  'Atrás-Der (120°)',
  'Diagonal Atrás (150°)',
  'Parte Trasera (180°)',
  'Atrás-Izq (210°)',
  'Diagonal Izq (240°)',
  'Lado Izq (270°)',
  'Frente-Izq (300°)',
  'Cierre (330°)',
];

async function compressImageToJpeg(
  source: CanvasImageSource,
  width: number,
  height: number,
): Promise<Blob> {
  const maxDim = 1080;
  const scale = Math.min(1, maxDim / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar el lienzo de compresión.');
  ctx.drawImage(source, 0, 0, w, h);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('No se pudo comprimir la foto.'))),
      'image/jpeg',
      0.82,
    );
  });
}

async function fileToCompressedFrame(file: File, angleDeg: number): Promise<CapturedFrame> {
  const bmp = await createImageBitmap(file);
  try {
    const blob = await compressImageToJpeg(bmp, bmp.width, bmp.height);
    return { blob, previewUrl: URL.createObjectURL(blob), angleDeg };
  } finally {
    bmp.close();
  }
}

async function extractFramesFromVideo(file: File, count = TARGET_COUNT): Promise<CapturedFrame[]> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.src = url;

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('No se pudo leer el video seleccionado.'));
    });
    const duration = Math.max(0.5, video.duration || 1);
    const out: CapturedFrame[] = [];
    for (let i = 0; i < count; i++) {
      const targetTime = Math.min(duration - 0.05, (i / count) * duration);
      await new Promise<void>((resolve) => {
        const onSeeked = () => {
          video.removeEventListener('seeked', onSeeked);
          resolve();
        };
        video.addEventListener('seeked', onSeeked);
        video.currentTime = targetTime;
      });
      const blob = await compressImageToJpeg(
        video,
        video.videoWidth || 1280,
        video.videoHeight || 720,
      );
      out.push({
        blob,
        previewUrl: URL.createObjectURL(blob),
        angleDeg: Math.round((i / count) * 360),
      });
    }
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function Capture360Wizard({
  assetId,
  assetName,
  open,
  onOpenChange,
  onSaved,
}: {
  assetId: string;
  assetName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (inspection: AssetInspection360View) => void;
}) {
  const [step, setStep] = useState<'guide' | 'camera' | 'preview'>('guide');
  const [frames, setFrames] = useState<CapturedFrame[]>([]);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [busyText, setBusyText] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const dragX = useRef<number | null>(null);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const clearFrames = () => {
    frames.forEach((f) => URL.revokeObjectURL(f.previewUrl));
    setFrames([]);
    setPreviewIdx(0);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      stopCamera();
      setStep('guide');
      setBusyText(null);
      setUploadProgress(0);
    }
    onOpenChange(nextOpen);
  };

  useEffect(() => () => stopCamera(), []);

  const startGuidedCamera = async () => {
    try {
      clearFrames();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setStep('camera');
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      toast.error(
        'No se pudo abrir la cámara. Puedes subir un video corto o fotos desde tu galería.',
      );
    }
  };

  const captureCameraShot = async () => {
    const v = videoRef.current;
    if (!v || v.videoWidth === 0) return;
    try {
      const blob = await compressImageToJpeg(v, v.videoWidth, v.videoHeight);
      const nextIndex = frames.length;
      const angleDeg = Math.round((nextIndex / TARGET_COUNT) * 360);
      const next = [...frames, { blob, previewUrl: URL.createObjectURL(blob), angleDeg }];
      setFrames(next);
      if (next.length >= TARGET_COUNT) {
        stopCamera();
        setStep('preview');
        toast.success('¡Vuelta 360° completada! Revisa el giro y guarda.');
      }
    } catch {
      toast.error('No se pudo capturar el cuadro.');
    }
  };

  const handleVideoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusyText('Extrayendo 12 ángulos HD del video…');
    try {
      clearFrames();
      const extracted = await extractFramesFromVideo(file, TARGET_COUNT);
      setFrames(extracted);
      setStep('preview');
      toast.success(`${extracted.length} ángulos extraídos del video`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error al procesar el video.');
    } finally {
      setBusyText(null);
      e.target.value = '';
    }
  };

  const handlePhotoFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files ?? []);
    if (list.length < 4) {
      toast.error('Selecciona al menos 4 fotos alrededor del activo (ideal 8 a 16).');
      e.target.value = '';
      return;
    }
    const capped = list.slice(0, 24);
    setBusyText(`Optimizando ${capped.length} fotos para giro 360°…`);
    try {
      clearFrames();
      const out: CapturedFrame[] = [];
      for (let i = 0; i < capped.length; i++) {
        out.push(await fileToCompressedFrame(capped[i]!, Math.round((i / capped.length) * 360)));
      }
      setFrames(out);
      setStep('preview');
      toast.success(`${out.length} fotos listas para previsualizar`);
    } catch {
      toast.error('No se pudieron procesar las fotos seleccionadas.');
    } finally {
      setBusyText(null);
      e.target.value = '';
    }
  };

  const saveAll = async () => {
    if (frames.length < 4) {
      toast.error('Necesitas al menos 4 ángulos para guardar la inspección 360°.');
      return;
    }
    setBusyText('Subiendo vistas 360°…');
    setUploadProgress(0);
    try {
      const uploaded: { objectKey: string; angleDeg: number }[] = [];
      for (let i = 0; i < frames.length; i++) {
        const f = frames[i]!;
        setBusyText(`Subiendo ángulo ${i + 1} de ${frames.length}…`);
        const presigned = await presignUploadAction('image/jpeg', f.blob.size);
        const putRes = await fetch(presigned.uploadUrl, {
          method: presigned.method,
          headers: presigned.headers,
          body: f.blob,
        });
        if (!putRes.ok) throw new Error(`Error al subir la foto ${i + 1}.`);
        uploaded.push({
          objectKey: presigned.key,
          angleDeg: Math.round((i / frames.length) * 360),
        });
        setUploadProgress(Math.round(((i + 1) / frames.length) * 100));
      }

      setBusyText('Guardando inspección en SILK…');
      const result = await saveInspection360Action(assetId, uploaded, []);
      if (!result.ok || !result.inspection) {
        toast.error(result.error ?? 'No se pudo guardar la inspección 360°.');
        return;
      }
      toast.success('¡Inspección 360° guardada! Ya puedes girar el activo y marcar defectos.');
      onSaved(result.inspection);
      clearFrames();
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Falló la subida de las fotos.');
    } finally {
      setBusyText(null);
      setUploadProgress(0);
    }
  };

  const nextLabel = ANGLE_LABELS[frames.length] ?? `Ángulo ${frames.length + 1}`;
  const pct = Math.min(100, Math.round((frames.length / TARGET_COUNT) * 100));

  return (
    <Drawer.Root open={open} onOpenChange={handleOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-[2px]" />
        <Drawer.Content className="pb-safe fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92vh] max-w-2xl flex-col rounded-t-3xl bg-white px-5 pt-3 shadow-2xl outline-none">
          <div className="mx-auto mb-3 h-1.5 w-12 shrink-0 rounded-full bg-slate-200" />
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <Drawer.Title className="text-base font-semibold text-slate-900">
                Asistente de Captura 360° · {assetName}
              </Drawer.Title>
              <Drawer.Description className="text-xs text-slate-500">
                Fotos reales en 360° sin alucinaciones para registrar golpes, marcas y seriales.
              </Drawer.Description>
            </div>
            <button
              type="button"
              onClick={() => handleOpenChange(false)}
              className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Cerrar asistente"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto py-4">
            {busyText ? (
              <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                <RotateCw className="h-8 w-8 animate-spin text-blue-600" />
                <p className="text-sm font-semibold text-slate-800">{busyText}</p>
                {uploadProgress > 0 && (
                  <div className="h-2 w-64 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                )}
              </div>
            ) : step === 'guide' ? (
              <div className="space-y-5">
                {/* Guía visual de 3 pasos */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                      <Sun className="h-4 w-4" />
                    </span>
                    <p className="mt-2 text-xs font-semibold text-slate-900">1. Buena luz</p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Ubica la herramienta o andamio en un lugar claro para que se noten rayones y
                      seriales.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                      <RotateCw className="h-4 w-4" />
                    </span>
                    <p className="mt-2 text-xs font-semibold text-slate-900">2. Gira en círculo</p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Camina despacio alrededor manteniendo siempre la misma distancia y altura.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                      <Sparkles className="h-4 w-4" />
                    </span>
                    <p className="mt-2 text-xs font-semibold text-slate-900">3. Marca defectos</p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Al guardar podrás girar el equipo 360° y fijar pines exactos sobre cualquier
                      daño.
                    </p>
                  </div>
                </div>

                {/* 3 métodos de captura */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Elige cómo quieres capturar
                  </p>

                  <button
                    type="button"
                    onClick={startGuidedCamera}
                    className="flex w-full items-center gap-3.5 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-left transition hover:bg-blue-50 active:scale-[0.99]"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm">
                      <Camera className="h-5 w-5" />
                    </span>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-slate-900">
                        Cámara guiada paso a paso (Recomendado)
                      </p>
                      <p className="text-xs text-slate-600">
                        Te indica cada ángulo (0° → 360°) en pantalla mientras tomas las fotos.
                      </p>
                    </div>
                  </button>

                  <label className="flex w-full cursor-pointer items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:bg-slate-50 active:scale-[0.99]">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
                      <Film className="h-5 w-5" />
                    </span>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-slate-900">
                        Grabar o subir video corto (6–8 s)
                      </p>
                      <p className="text-xs text-slate-600">
                        Da una vuelta grabando video y SILK extrae automáticamente 12 ángulos HD.
                      </p>
                    </div>
                    <input
                      type="file"
                      accept="video/*"
                      capture="environment"
                      onChange={handleVideoFile}
                      className="hidden"
                    />
                  </label>

                  <label className="flex w-full cursor-pointer items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:bg-slate-50 active:scale-[0.99]">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                      <Images className="h-5 w-5" />
                    </span>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-slate-900">
                        Subir fotos de galería (4 a 24 fotos)
                      </p>
                      <p className="text-xs text-slate-600">
                        Selecciona fotos tomadas alrededor del equipo en orden circular.
                      </p>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handlePhotoFiles}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            ) : step === 'camera' ? (
              <div className="space-y-4">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-slate-950">
                  <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
                  {/* Retícula circular guía */}
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="h-48 w-48 rounded-full border-2 border-dashed border-white/60 shadow-[0_0_0_9999px_rgba(0,0,0,0.22)]" />
                  </div>
                  <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                    <span className="rounded-full bg-slate-950/75 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md">
                      Paso {Math.min(frames.length + 1, TARGET_COUNT)}/{TARGET_COUNT} · {nextLabel}
                    </span>
                    <span className="rounded-full bg-blue-600/90 px-2.5 py-1 text-xs font-bold text-white">
                      {pct}%
                    </span>
                  </div>
                  <div className="absolute inset-x-4 bottom-3">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/25">
                      <div
                        className="h-full rounded-full bg-emerald-400 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-center text-[11px] font-medium text-white drop-shadow">
                      Centra el equipo en el círculo, toma la foto y da un paso a la derecha
                    </p>
                  </div>
                </div>

                {frames.length > 0 && (
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {frames.map((f, i) => (
                      <img
                        key={f.previewUrl}
                        src={f.previewUrl}
                        alt={`Vista ${i + 1}`}
                        className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 object-cover"
                      />
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={frames.length === 0}
                    onClick={() => {
                      const last = frames[frames.length - 1];
                      if (last) URL.revokeObjectURL(last.previewUrl);
                      setFrames((prev) => prev.slice(0, -1));
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 disabled:opacity-40"
                  >
                    <RotateCcw className="h-4 w-4" /> Deshacer
                  </button>

                  <button
                    type="button"
                    onClick={captureCameraShot}
                    className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg ring-4 ring-blue-100 transition active:scale-90"
                    aria-label="Tomar foto del ángulo actual"
                  >
                    <Camera className="h-6 w-6" />
                  </button>

                  <button
                    type="button"
                    disabled={frames.length < 4}
                    onClick={() => {
                      stopCamera();
                      setStep('preview');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-semibold text-white disabled:opacity-40"
                  >
                    <CheckCircle2 className="h-4 w-4" /> Listo ({frames.length})
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div
                  className="relative aspect-[4/3] w-full cursor-grab select-none overflow-hidden rounded-2xl bg-slate-900 active:cursor-grabbing"
                  onPointerDown={(e) => {
                    dragX.current = e.clientX;
                  }}
                  onPointerMove={(e) => {
                    if (dragX.current === null || frames.length === 0) return;
                    const dx = e.clientX - dragX.current;
                    if (Math.abs(dx) >= 18) {
                      const delta = dx > 0 ? 1 : -1;
                      setPreviewIdx((prev) => (prev + delta + frames.length) % frames.length);
                      dragX.current = e.clientX;
                    }
                  }}
                  onPointerUp={() => {
                    dragX.current = null;
                  }}
                  onPointerLeave={() => {
                    dragX.current = null;
                  }}
                >
                  {frames[previewIdx] && (
                    <img
                      src={frames[previewIdx]!.previewUrl}
                      alt={`Previsualización ángulo ${previewIdx + 1}`}
                      draggable={false}
                      className="h-full w-full object-contain"
                    />
                  )}
                  <span className="absolute left-3 top-3 rounded-full bg-slate-950/75 px-3 py-1 text-xs font-semibold text-white">
                    Arrastra para probar el giro · {previewIdx + 1}/{frames.length}
                  </span>
                </div>

                <input
                  type="range"
                  min={0}
                  max={Math.max(0, frames.length - 1)}
                  value={previewIdx}
                  onChange={(e) => setPreviewIdx(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />

                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={saveAll}
                    className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 active:scale-[0.98]"
                  >
                    <Upload className="h-4 w-4" />
                    Guardar inspección 360° ({frames.length} vistas)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearFrames();
                      setStep('guide');
                    }}
                    className="rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Repetir
                  </button>
                </div>
              </div>
            )}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
