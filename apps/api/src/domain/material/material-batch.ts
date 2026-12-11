export const EXPIRATION_STATUSES = ['vigente', 'por_vencer', 'vencido'] as const;
export type ExpirationStatus = (typeof EXPIRATION_STATUSES)[number];

export interface MaterialBatch {
  id: string;
  tenantId: string;
  materialCode: string;
  materialName: string;
  lotNumber: string | null;
  manufacturedAt: Date | null;
  expiresAt: Date | null;
  quantity: number;
  remainingQuantity: number;
  unit: string;
  containerCode: string | null;
  projectId: string | null;
  observations: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const MS_PER_DAY = 86_400_000;

/**
 * Determina el estado de vencimiento de un lote de material de obra.
 * Los materiales sin fecha de vencimiento (`expiresAt = null`) se consideran `vigente`.
 */
export const getExpirationStatus = (
  batch: Pick<MaterialBatch, 'expiresAt'>,
  now: Date = new Date(),
  warningDays = 30,
): ExpirationStatus => {
  if (batch.expiresAt === null) return 'vigente';

  const msUntilExpiry = batch.expiresAt.getTime() - now.getTime();
  if (msUntilExpiry <= 0) return 'vencido';

  const warningWindowMs = Math.max(0, warningDays) * MS_PER_DAY;
  if (msUntilExpiry <= warningWindowMs) return 'por_vencer';

  return 'vigente';
};

/**
 * Busca sobrantes reutilizables por código de material en contenedores/obras:
 * - Excluye lotes sin saldo (`remainingQuantity <= 0`) y lotes vencidos (`vencido`).
 * - Ordena bajo criterio FEFO (First Expired, First Out): primero los que vencen antes;
 *   los lotes sin fecha de vencimiento van al final. En empate, prioriza el saldo más pequeño.
 */
export const findReusableLeftovers = (
  batches: readonly MaterialBatch[],
  materialCode: string,
  now: Date = new Date(),
): MaterialBatch[] => {
  const normalizedCode = materialCode.trim().toUpperCase();
  if (normalizedCode.length === 0) return [];

  return batches
    .filter(
      (batch) =>
        batch.materialCode.trim().toUpperCase() === normalizedCode &&
        batch.remainingQuantity > 0 &&
        getExpirationStatus(batch, now) !== 'vencido',
    )
    .sort((a, b) => {
      if (a.expiresAt && b.expiresAt) {
        const diff = a.expiresAt.getTime() - b.expiresAt.getTime();
        if (diff !== 0) return diff;
      } else if (a.expiresAt && !b.expiresAt) {
        return -1;
      } else if (!a.expiresAt && b.expiresAt) {
        return 1;
      }

      if (a.remainingQuantity !== b.remainingQuantity) {
        return a.remainingQuantity - b.remainingQuantity;
      }

      return a.id.localeCompare(b.id);
    });
};
