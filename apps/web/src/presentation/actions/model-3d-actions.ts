'use server';

import { revalidatePath } from 'next/cache';
import type { PresignedUpload } from '@/application/ports/gateways';
import { AppError } from '@/domain/errors';
import type { AssetModel3dView } from '@/domain/model-3d';
import { getContainer } from '@/infrastructure/container';

export interface PresignModel3dResult {
  ok: boolean;
  upload?: PresignedUpload;
  error?: string;
}

export interface SaveModel3dResult {
  ok: boolean;
  model?: AssetModel3dView;
  error?: string;
}

export async function presignModel3dAction(byteSize: number): Promise<PresignModel3dResult> {
  try {
    const { assets } = await getContainer();
    const upload = await assets.presign({
      contentType: 'model/gltf-binary',
      byteSize,
    });
    return { ok: true, upload };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AppError ? err.message : 'No se pudo preparar la subida del modelo 3D.',
    };
  }
}

export async function saveModel3dAction(
  assetId: string,
  objectKey: string,
): Promise<SaveModel3dResult> {
  try {
    const { assets } = await getContainer();
    if (!assets.saveModel3d) {
      return { ok: false, error: 'El servicio de modelos 3D no está disponible.' };
    }
    const model = await assets.saveModel3d(assetId, objectKey);
    revalidatePath(`/activos/${assetId}`);
    return { ok: true, model };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AppError ? err.message : 'No se pudo guardar el modelo 3D.',
    };
  }
}
