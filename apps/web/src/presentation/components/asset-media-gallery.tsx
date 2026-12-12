'use client';

import { Camera, Film, Loader2, Play, Trash2, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import type { AssetMediaView } from '@/domain/asset-media';
import {
  addAssetMediaAction,
  deleteAssetMediaAction,
  presignMediaAction,
} from '@/presentation/actions/asset-media-actions';
import { formatDateTime } from '@/presentation/components/format';
import { Card } from '@/presentation/components/ui/card';
import { ScaffoldBadge, isScaffoldAsset } from '@/presentation/components/ui/scaffold-icon';

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/quicktime',
  'video/webm',
]);
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

interface Props {
  assetId: string;
  assetName: string;
  assetCode?: string;
  assetType?: string;
  canEdit: boolean;
  initialItems: AssetMediaView[];
}

export function AssetMediaGallery({
  assetId,
  assetName,
  assetCode,
  assetType,
  canEdit,
  initialItems,
}: Props) {
  const scaffold = isScaffoldAsset({ code: assetCode, type: assetType, name: assetName });
  const [items, setItems] = useState<AssetMediaView[]>(initialItems);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [active, setActive] = useState<AssetMediaView | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const inferContentType = (file: File): string | null => {
    if (ALLOWED_TYPES.has(file.type)) return file.type;
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
    if (lower.endsWith('.png')) return 'image/png';
    if (lower.endsWith('.webp')) return 'image/webp';
    if (lower.endsWith('.mp4')) return 'video/mp4';
    if (lower.endsWith('.mov')) return 'video/quicktime';
    if (lower.endsWith('.webm')) return 'video/webm';
    return null;
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;

    setUploading(true);
    let uploadedCount = 0;

    try {
      for (const file of files) {
        const contentType = inferContentType(file);
        if (!contentType) {
          toast.error(`Formato no soportado (${file.name}). Usa JPG, PNG, WebP, MP4, MOV o WebM.`);
          continue;
        }
        const isVideo = contentType.startsWith('video/');
        const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_PHOTO_BYTES;
        if (file.size === 0 || file.size > maxBytes) {
          toast.error(
            isVideo
              ? `${file.name} supera el límite de 50 MB para video.`
              : `${file.name} supera el límite de 8 MB para foto.`,
          );
          continue;
        }

        const presigned = await presignMediaAction(contentType, file.size);
        if (!presigned.ok || !presigned.upload) {
          toast.error(presigned.error ?? 'No se pudo preparar la subida.');
          continue;
        }

        const putRes = await fetch(presigned.upload.uploadUrl, {
          method: presigned.upload.method,
          headers: presigned.upload.headers,
          body: file,
        });
        if (!putRes.ok) {
          toast.error(`Error al subir ${file.name} (HTTP ${putRes.status}).`);
          continue;
        }

        const saved = await addAssetMediaAction(assetId, {
          objectKey: presigned.upload.key,
          contentType,
        });
        if (!saved.ok || !saved.item) {
          toast.error(saved.error ?? 'No se pudo guardar el archivo.');
          continue;
        }

        setItems((prev) => [saved.item!, ...prev]);
        uploadedCount += 1;
      }

      if (uploadedCount > 0) {
        toast.success(
          uploadedCount === 1
            ? 'Archivo subido y visible en web y celular.'
            : `${uploadedCount} archivos subidos y visibles en web y celular.`,
        );
      }
    } catch {
      toast.error('Error de conexión al subir el archivo.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (item: AssetMediaView) => {
    setDeletingId(item.id);
    try {
      const res = await deleteAssetMediaAction(assetId, item.id);
      if (!res.ok) {
        toast.error(res.error ?? 'No se pudo eliminar.');
        return;
      }
      setItems((prev) => prev.filter((m) => m.id !== item.id));
      if (active?.id === item.id) setActive(null);
      toast.success('Archivo eliminado.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <>
      <Card
        className="mt-6"
        title="Fotos y videos del activo"
        action={
          canEdit ? (
            <>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
                className="hidden"
                onChange={handleFileChange}
                disabled={uploading}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
              >
                {uploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                {uploading ? 'Subiendo…' : 'Subir foto o video'}
              </button>
            </>
          ) : undefined
        }
      >
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <Camera className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-slate-900">
              Aún no hay fotos ni videos de {assetName}
            </p>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              Toma fotos o graba videos desde la app del celular o súbelos aquí para ver el estado
              real del equipo en cualquier momento.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {items.map((item) => (
              <div
                key={item.id}
                className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-950"
              >
                <button
                  type="button"
                  onClick={() => setActive(item)}
                  className="relative block aspect-square w-full overflow-hidden text-left"
                >
                  {item.kind === 'video' ? (
                    <>
                      <video
                        src={item.url}
                        muted
                        playsInline
                        preload="metadata"
                        className="h-full w-full object-cover opacity-85 transition group-hover:scale-105"
                      />
                      <span className="absolute inset-0 flex items-center justify-center">
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/65 text-white shadow-lg backdrop-blur-sm">
                          <Play className="ml-0.5 h-5 w-5 fill-current" />
                        </span>
                      </span>
                      <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                        <Film className="h-3 w-3" /> Video
                      </span>
                    </>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.url}
                      alt={item.caption ?? `Foto de ${assetName}`}
                      className="h-full w-full object-cover transition group-hover:scale-105"
                    />
                  )}
                  {scaffold && (
                    <ScaffoldBadge
                      label="Andamio · Evidencia"
                      className="absolute bottom-2 left-2 max-w-[calc(100%-1rem)] shadow-sm"
                    />
                  )}
                </button>
                <div className="flex items-center justify-between gap-2 bg-white px-2.5 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-slate-800">
                      {item.caption ?? item.uploadedByName}
                    </p>
                    <p className="truncate text-[10px] text-slate-400">
                      {formatDateTime(item.createdAt)}
                    </p>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      disabled={deletingId === item.id}
                      onClick={() => handleDelete(item)}
                      title="Eliminar"
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                    >
                      {deletingId === item.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {active && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setActive(null)}
        >
          <div
            className="relative w-full max-w-4xl overflow-hidden rounded-2xl bg-slate-950 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-white">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{active.caption ?? assetName}</p>
                <p className="text-xs text-slate-400">
                  {active.uploadedByName} · {formatDateTime(active.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActive(null)}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex max-h-[78vh] items-center justify-center bg-black">
              {scaffold && (
                <ScaffoldBadge
                  size="md"
                  label="Andamio · Evidencia"
                  className="absolute bottom-3 left-3 z-10 shadow-md"
                />
              )}
              {active.kind === 'video' ? (
                <video
                  src={active.url}
                  controls
                  autoPlay
                  playsInline
                  className="max-h-[78vh] w-full"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={active.url}
                  alt={active.caption ?? assetName}
                  className="max-h-[78vh] w-auto object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
