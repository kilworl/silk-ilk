'use server';

import { revalidatePath } from 'next/cache';
import { importInventory } from '@/application/use-cases/import-inventory';
import { AppError } from '@/domain/errors';
import type { ImportReport } from '@/domain/inventory-import';
import { getContainer } from '@/infrastructure/container';

export interface ImportFormState {
  message?: string;
  report?: ImportReport;
}

export async function importInventoryAction(
  _prev: ImportFormState,
  form: FormData,
): Promise<ImportFormState> {
  const { assets } = await getContainer();
  const file = form.get('file');
  const dryRun = form.get('mode') !== 'commit';
  try {
    const result = await importInventory({ assets }, file instanceof File ? file : null, {
      dryRun,
    });
    if (!result.ok) return { message: result.message };
    if (result.report.created.length) revalidatePath('/inventario');
    return { report: result.report };
  } catch (error) {
    return {
      message: error instanceof AppError ? error.message : 'No se pudo procesar el archivo.',
    };
  }
}
