'use server';

import { revalidatePath } from 'next/cache';
import {
  createProject,
  createUser,
  updateProject,
  updateUser,
} from '@/application/use-cases/manage-catalog';
import { AppError } from '@/domain/errors';
import { getContainer } from '@/infrastructure/container';

export interface CatalogFormState {
  errors?: Record<string, string>;
  message?: string;
  ok?: boolean;
}

export async function createProjectAction(
  _prev: CatalogFormState,
  form: FormData,
): Promise<CatalogFormState> {
  const { catalog } = await getContainer();
  try {
    const result = await createProject({ catalog }, Object.fromEntries(form));
    if (!result.ok) return { errors: result.errors };
  } catch (error) {
    return { message: error instanceof AppError ? error.message : 'No se pudo crear el proyecto.' };
  }
  revalidatePath('/proyectos');
  return { ok: true };
}

export async function toggleProjectAction(id: string, active: boolean): Promise<void> {
  const { catalog } = await getContainer();
  await updateProject({ catalog }, id, { active });
  revalidatePath('/proyectos');
}

export async function createUserAction(
  _prev: CatalogFormState,
  form: FormData,
): Promise<CatalogFormState> {
  const { catalog } = await getContainer();
  try {
    const result = await createUser({ catalog }, Object.fromEntries(form));
    if (!result.ok) return { errors: result.errors };
  } catch (error) {
    return { message: error instanceof AppError ? error.message : 'No se pudo crear el usuario.' };
  }
  revalidatePath('/usuarios');
  return { ok: true };
}

export async function toggleUserAction(id: string, active: boolean): Promise<void> {
  const { catalog } = await getContainer();
  await updateUser({ catalog }, id, { active });
  revalidatePath('/usuarios');
}
