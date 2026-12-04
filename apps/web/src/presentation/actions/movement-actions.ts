'use server';

import { revalidatePath } from 'next/cache';
import { registerMovement } from '@/application/use-cases/register-movement';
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

/**
 * Los tipos permitidos se consultan al servidor en cada envío: el navegador solo
 * manda el código elegido, nunca la definición.
 */
export async function registerMovementAction(
  raw: Record<string, unknown>,
): Promise<MovementFormState> {
  const { assets } = await getContainer();
  try {
    const { allowedMovementTypes } = await assets.get(String(raw.assetId ?? ''));
    const result = await registerMovement({ assets }, raw, allowedMovementTypes);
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
