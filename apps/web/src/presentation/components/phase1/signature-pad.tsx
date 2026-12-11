'use client';

import { CheckCircle2, Eraser, PenLine } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';

interface SignaturePadProps {
  signerName: string;
  onConfirm: (payload: { dataUrl: string; signedAt: string; hash: string }) => void;
  confirmedSignature?: { dataUrl: string; signedAt: string; hash: string } | null;
}

export function SignaturePad({ signerName, onConfirm, confirmedSignature }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [hasStrokes, setHasStrokes] = useState(false);

  const getPoint = useCallback((event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }, []);

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    const pt = getPoint(event);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    setHasStrokes(true);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = getPoint(event);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (canvas && canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasStrokes(false);
  };

  const handleConfirm = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasStrokes) return;
    const dataUrl = canvas.toDataURL('image/png');
    const signedAt = new Date().toLocaleString('es-CO', {
      dateStyle: 'short',
      timeStyle: 'medium',
    });
    const hash = `ILK-SIG-${Math.abs(dataUrl.length * 7919)
      .toString(16)
      .toUpperCase()
      .slice(0, 8)}`;
    onConfirm({ dataUrl, signedAt, hash });
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
            <PenLine className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-800">
              Firma electrónica de recepción en frente
            </p>
            <p className="text-xs text-slate-500">
              Responsable: <span className="font-medium text-slate-700">{signerName}</span>
            </p>
          </div>
        </div>
        {confirmedSignature && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/20">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
            Firmado · {confirmedSignature.hash}
          </span>
        )}
      </div>

      <div className="relative overflow-hidden rounded-xl border border-dashed border-slate-300 bg-white">
        <canvas
          ref={canvasRef}
          width={640}
          height={180}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="h-36 w-full cursor-crosshair touch-none"
          aria-label="Lienzo de firma electrónica"
        />
        {!hasStrokes && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-slate-400">
            <span className="text-xs font-medium">
              Firme aquí con el dedo, lápiz óptico o mouse
            </span>
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-6 bottom-5 border-b border-slate-200" />
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleClear}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
        >
          <Eraser className="h-3.5 w-3.5" aria-hidden />
          Limpiar trazo
        </button>

        <button
          type="button"
          disabled={!hasStrokes}
          onClick={handleConfirm}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
          Sellar recepción con firma
        </button>
      </div>

      {confirmedSignature && (
        <div className="mt-3 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5">
          <div
            role="img"
            aria-label={`Firma registrada de ${signerName}`}
            className="h-12 w-28 shrink-0 rounded-lg border border-emerald-200 bg-white bg-contain bg-center bg-no-repeat"
            style={{ backgroundImage: `url(${confirmedSignature.dataUrl})` }}
          />
          <div className="min-w-0 text-xs text-emerald-900">
            <p className="font-semibold">Constancia digital generada</p>
            <p className="truncate text-emerald-700">
              {confirmedSignature.signedAt} · Hash {confirmedSignature.hash}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
