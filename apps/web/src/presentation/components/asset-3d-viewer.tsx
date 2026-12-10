'use client';

import { Box, Eye, Loader2, RotateCw, Sparkles, Upload } from 'lucide-react';
import { createElement, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { AssetType } from '@/domain/asset';
import type { AssetModel3dView } from '@/domain/model-3d';
import {
  presignModel3dAction,
  saveModel3dAction,
} from '@/presentation/actions/model-3d-actions';
import { formatDateTime } from '@/presentation/components/format';
import { Card } from '@/presentation/components/ui/card';

const MODEL_VIEWER_SCRIPT =
  'https://ajax.googleapis.com/ajax/libs/model-viewer/4.0.0/model-viewer.min.js';
const MAX_GLB_BYTES = 25 * 1024 * 1024;

interface Props {
  assetId: string;
  assetName: string;
  assetType: AssetType;
  canEdit: boolean;
  initialModel: AssetModel3dView | null;
}

export function Asset3dViewer({
  assetId,
  assetName,
  assetType,
  canEdit,
  initialModel,
}: Props) {
  const [model, setModel] = useState<AssetModel3dView | null>(initialModel);
  const [scriptReady, setScriptReady] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (customElements.get('model-viewer')) {
      setScriptReady(true);
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${MODEL_VIEWER_SCRIPT}"]`,
    );
    if (existing) {
      const onLoad = () => setScriptReady(true);
      existing.addEventListener('load', onLoad);
      return () => existing.removeEventListener('load', onLoad);
    }
    const script = document.createElement('script');
    script.type = 'module';
    script.src = MODEL_VIEWER_SCRIPT;
    script.async = true;
    script.onload = () => setScriptReady(true);
    document.head.appendChild(script);
  }, []);

  const src = model?.url ?? `/models/${assetType}.glb`;
  const isCustom = Boolean(model);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.glb')) {
      toast.error('Selecciona un archivo en formato .glb (glTF binario).');
      return;
    }
    if (file.size === 0 || file.size > MAX_GLB_BYTES) {
      toast.error('El archivo .glb debe pesar entre 1 byte y 25 MB.');
      return;
    }

    setUploading(true);
    try {
      const presigned = await presignModel3dAction(file.size);
      if (!presigned.ok || !presigned.upload) {
        toast.error(presigned.error ?? 'No se pudo preparar la subida.');
        return;
      }

      const putRes = await fetch(presigned.upload.uploadUrl, {
        method: presigned.upload.method,
        headers: presigned.upload.headers,
        body: file,
      });
      if (!putRes.ok) {
        toast.error(`Error al subir el archivo 3D (HTTP ${putRes.status}).`);
        return;
      }

      const saved = await saveModel3dAction(assetId, presigned.upload.key);
      if (!saved.ok || !saved.model) {
        toast.error(saved.error ?? 'No se pudo asociar el modelo 3D al activo.');
        return;
      }

      setModel(saved.model);
      toast.success('Modelo 3D (.glb) actualizado para web y celular.');
    } catch {
      toast.error('No se pudo subir el modelo 3D. Revisa tu conexión.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card
      className="mt-6"
      title="Gemelo digital 3D y Realidad Aumentada"
      action={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <RotateCw className={`h-3.5 w-3.5 ${autoRotate ? 'text-blue-600' : 'text-slate-400'}`} />
            {autoRotate ? 'Rotación activa' : 'Rotación pausada'}
          </button>
          {canEdit && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".glb,model/gltf-binary"
                className="hidden"
                onChange={handleFileChange}
                disabled={uploading}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
              >
                {uploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                {uploading ? 'Subiendo .glb…' : isCustom ? 'Reemplazar .glb' : 'Subir modelo .glb'}
              </button>
            </>
          )}
        </div>
      }
    >
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900">
        <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md ${
              isCustom
                ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/30'
                : 'bg-blue-500/20 text-blue-200 ring-1 ring-blue-400/30'
            }`}
          >
            {isCustom ? <Sparkles className="h-3 w-3" /> : <Box className="h-3 w-3" />}
            {isCustom ? 'Modelo 3D propio (.glb)' : 'Modelo 3D industrial base'}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-slate-200 backdrop-blur-md">
            <Eye className="h-3 w-3" /> Arrastra para rotar · Rueda para zoom
          </span>
        </div>

        <div className="h-[340px] w-full sm:h-[400px]">
          {scriptReady ? (
            createElement('model-viewer', {
              src,
              alt: `Modelo 3D de ${assetName}`,
              'camera-controls': true,
              'auto-rotate': autoRotate ? true : undefined,
              'shadow-intensity': '1',
              'environment-image': 'neutral',
              exposure: '1.05',
              ar: true,
              'ar-modes': 'webxr scene-viewer quick-look',
              loading: 'eager',
              style: { width: '100%', height: '100%', backgroundColor: 'transparent' },
            })
          ) : (
            <div className="flex h-full w-full items-center justify-center gap-2 text-sm text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin" /> Cargando visor 3D…
            </div>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          {isCustom && model
            ? `Subido por ${model.uploadedByName} · ${formatDateTime(model.updatedAt)}`
            : 'Este activo muestra el modelo 3D fotorrealista de su categoría. Puedes subir un .glb específico cuando lo necesites.'}
        </span>
        <span className="font-medium text-slate-600">
          Compatible con AR en iPhone (Quick Look) y Android (Scene Viewer)
        </span>
      </div>
    </Card>
  );
}
