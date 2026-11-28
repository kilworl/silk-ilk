import { checkImportFile, type ImportReport } from '@/domain/inventory-import';
import type { AssetGateway } from '../ports/gateways';

export type ImportResult = { ok: true; report: ImportReport } | { ok: false; message: string };

export interface UploadedFile {
  name: string;
  size: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}

/** Valida el archivo en el panel y lo envía a la API (vista previa o carga definitiva). */
export const importInventory = async (
  deps: { assets: AssetGateway },
  file: UploadedFile | null,
  options: { dryRun: boolean },
): Promise<ImportResult> => {
  const problem = checkImportFile(file);
  if (problem || !file) return { ok: false, message: problem ?? 'Archivo inválido.' };
  const report = await deps.assets.importInventory(await file.arrayBuffer(), options);
  return { ok: true, report };
};
