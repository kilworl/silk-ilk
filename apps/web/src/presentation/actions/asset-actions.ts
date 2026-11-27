'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createAsset } from '@/application/use-cases/create-asset';
import { AppError } from '@/domain/errors';
import { getContainer } from '@/infrastructure/container';

export interface AssetFormState {
  errors?: Record<string, string>;
  message?: string;
}

export async function createAssetAction(
  _prev: AssetFormState,
  form: FormData,
): Promise<AssetFormState> {
  const { assets } = await getContainer();
  let assetId: string;
  try {
    const result = await createAsset({ assets }, Object.fromEntries(form));
    if (!result.ok) return { errors: result.errors };
    assetId = result.asset.id;
  } catch (error) {
    return { message: error instanceof AppError ? error.message : 'No se pudo crear el activo.' };
  }
  revalidatePath('/inventario');
  redirect(`/activos/${assetId}?nuevo=1`);
}
