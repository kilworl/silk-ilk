'use server';

import { revalidatePath } from 'next/cache';
import { registerMovement } from '@/application/use-cases/register-movement';
import type { MovementType } from '@/domain/movement';
import { AppError } from '@/domain/errors';
import { getContainer } from '@/infrastructure/container';

export interface MovementFormState {
  errors?: Record<string, string>;
  message?: string;
  ok?: boolean;
}

export async function presignUploadAction(contentType: string, byteSize: number) {
  const { assets } = await getContainer();
  return assets.presign({ contentType, byteSize });
}

export async function registerMovementAction(
  allowed: MovementType[],
  raw: Record<string, unknown>,
): Promise<MovementFormState> {
  const { assets } = await getContainer();
  try {
    const result = await registerMovement({ assets }, raw, allowed);
    if (!result.ok) return { errors: result.errors };
  } catch (error) {
    return {
      message: error instanceof AppError ? error.message : 'No se pudo registrar el movimiento.',
    };
  }
  const assetId = String(raw.assetId ?? '');
  revalidatePath(`/activos/${assetId}`);
  revalidatePath('/inventario');
  revalidatePath('/alertas');
  return { ok: true };
}
