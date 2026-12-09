'use server';

import { revalidatePath } from 'next/cache';
import type { AlertThresholds } from '@/domain/alert';
import { AppError } from '@/domain/errors';
import { getContainer } from '@/infrastructure/container';

export interface UpdateAlertThresholdsResult {
  ok: boolean;
  thresholds?: AlertThresholds;
  error?: string;
}

export async function updateAlertThresholdsAction(
  input: AlertThresholds,
): Promise<UpdateAlertThresholdsResult> {
  const prolongedUseDays = Math.round(Number(input.prolongedUseDays));
  const maintenanceDays = Math.round(Number(input.maintenanceDays));

  if (
    !Number.isInteger(prolongedUseDays) ||
    prolongedUseDays < 1 ||
    prolongedUseDays > 365 ||
    !Number.isInteger(maintenanceDays) ||
    maintenanceDays < 1 ||
    maintenanceDays > 365
  ) {
    return { ok: false, error: 'Los días deben ser números enteros entre 1 y 365.' };
  }

  try {
    const container = await getContainer();
    const thresholds = await container.assets.updateAlertThresholds({
      prolongedUseDays,
      maintenanceDays,
    });
    revalidatePath('/alertas');
    revalidatePath('/');
    return { ok: true, thresholds };
  } catch (err) {
    if (err instanceof AppError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: 'No se pudieron guardar los umbrales de alertas.' };
  }
}
