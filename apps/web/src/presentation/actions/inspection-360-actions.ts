'use server';

import { revalidatePath } from 'next/cache';
import { AppError } from '@/domain/errors';
import type { AssetInspection360View, DefectPin } from '@/domain/inspection-360';
import { getContainer } from '@/infrastructure/container';

export interface Inspection360ActionResult {
  ok: boolean;
  inspection?: AssetInspection360View;
  error?: string;
}

export async function saveInspection360Action(
  assetId: string,
  frames: { objectKey: string; angleDeg: number }[],
  pins: DefectPin[] = [],
): Promise<Inspection360ActionResult> {
  try {
    const { assets } = await getContainer();
    const inspection = await assets.saveInspection360(assetId, { frames, pins });
    revalidatePath(`/activos/${assetId}`);
    return { ok: true, inspection };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AppError ? err.message : 'No se pudo guardar la captura 360°.',
    };
  }
}

export async function updateInspection360PinsAction(
  assetId: string,
  pins: DefectPin[],
): Promise<Inspection360ActionResult> {
  try {
    const { assets } = await getContainer();
    const inspection = await assets.updateInspection360Pins(assetId, pins);
    revalidatePath(`/activos/${assetId}`);
    return { ok: true, inspection };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof AppError ? err.message : 'No se pudieron actualizar los pines.',
    };
  }
}
