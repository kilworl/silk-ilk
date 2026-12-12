'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  createMovementType,
  setMovementTypeActive,
  updateMovementType,
} from '@/application/use-cases/manage-movement-types';
import { canManageMovementTypes } from '@/domain/catalog';
import { AppError } from '@/domain/errors';
import { getContainer } from '@/infrastructure/container';

export interface MovementTypeFormState {
  errors?: Record<string, string>;
  message?: string;
  ok?: boolean;
}

const fromForm = (form: FormData): Record<string, unknown> => ({
  ...Object.fromEntries(form),
  fromStatuses: form.getAll('fromStatuses'),
});

/** Solo el administrador gestiona tipos; la API lo vuelve a exigir. */
const admin = async () => {
  const container = await getContainer();
  if (!canManageMovementTypes(container.session.user)) redirect('/inventario');
  return container;
};

export async function createMovementTypeAction(
  _prev: MovementTypeFormState,
  form: FormData,
): Promise<MovementTypeFormState> {
  const { movementTypes } = await admin();
  try {
    const result = await createMovementType({ movementTypes }, fromForm(form));
    if (!result.ok) return { errors: result.errors };
  } catch (error) {
    return { message: error instanceof AppError ? error.message : 'No se pudo crear el tipo.' };
  }
  revalidatePath('/tipos-movimiento');
  return { ok: true };
}

export async function updateMovementTypeAction(
  id: string,
  _prev: MovementTypeFormState,
  form: FormData,
): Promise<MovementTypeFormState> {
  const { movementTypes } = await admin();
  try {
    const result = await updateMovementType({ movementTypes }, id, fromForm(form));
    if (!result.ok) return { errors: result.errors };
  } catch (error) {
    return { message: error instanceof AppError ? error.message : 'No se pudo guardar el tipo.' };
  }
  revalidatePath('/tipos-movimiento');
  redirect('/tipos-movimiento');
}

export async function toggleMovementTypeAction(id: string, active: boolean): Promise<void> {
  const { movementTypes } = await admin();
  await setMovementTypeActive({ movementTypes }, id, active);
  revalidatePath('/tipos-movimiento');
}
