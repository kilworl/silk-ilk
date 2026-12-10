'use server';

import { revalidatePath } from 'next/cache';
import type { PresignedUpload } from '@/application/ports/gateways';
import type { AssetMediaView } from '@/domain/asset-media';
import { AppError } from '@/domain/errors';
import { getContainer } from '@/infrastructure/container';

export interface PresignMediaResult {
  ok: boolean;
  upload?: PresignedUpload;
  error?: string;
}

export interface AddMediaResult {
  ok: boolean;
  item?: AssetMediaView;
  error?: string;
}

export interface DeleteMediaResult {
  ok: boolean;
  error?: string;
}

export async function presignMediaAction(
  contentType: string,
  byteSize: number,
): Promise<PresignMediaResult> {
  try {
    const { assets } = await getContainer();
    const upload = await assets.presign({ contentType, byteSize });
    return { ok: true, upload };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AppError ? err.message : 'No se pudo preparar la subida del archivo.',
    };
  }
}

export async function addAssetMediaAction(
  assetId: string,
  input: { objectKey: string; contentType: string; caption?: string | null },
): Promise<AddMediaResult> {
  try {
    const { assets } = await getContainer();
    if (!assets.addMedia) {
      return { ok: false, error: 'El servicio multimedia no está disponible.' };
    }
    const item = await assets.addMedia(assetId, input);
    revalidatePath(`/activos/${assetId}`);
    return { ok: true, item };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AppError ? err.message : 'No se pudo guardar el archivo.',
    };
  }
}

export async function deleteAssetMediaAction(
  assetId: string,
  mediaId: string,
): Promise<DeleteMediaResult> {
  try {
    const { assets } = await getContainer();
    if (!assets.deleteMedia) {
      return { ok: false, error: 'El servicio multimedia no está disponible.' };
    }
    await assets.deleteMedia(assetId, mediaId);
    revalidatePath(`/activos/${assetId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AppError ? err.message : 'No se pudo eliminar el archivo.',
    };
  }
}
