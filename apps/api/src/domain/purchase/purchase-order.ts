export const PURCHASE_ITEM_STATUSES = [
  'pendiente',
  'completo',
  'parcial',
  'faltante',
  'danado',
] as const;
export type PurchaseItemStatus = (typeof PURCHASE_ITEM_STATUSES)[number];

export const PURCHASE_DELIVERY_MODES = ['directo_frente', 'bodega'] as const;
export type PurchaseDeliveryMode = (typeof PURCHASE_DELIVERY_MODES)[number];

export const PURCHASE_ORDER_STATUSES = [
  'abierta',
  'recibida_parcial',
  'recibida_completa',
  'cerrada',
  'cancelada',
] as const;
export type PurchaseOrderStatus = (typeof PURCHASE_ORDER_STATUSES)[number];

export interface PurchaseOrderItem {
  id: string;
  purchaseOrderId: string;
  sku: string | null;
  description: string;
  unit: string;
  orderedQty: number;
  receivedQty: number;
  status: PurchaseItemStatus;
  notes: string | null;
}

export interface PurchaseOrder {
  id: string;
  tenantId: string;
  orderNumber: string;
  projectId: string | null;
  supplierName: string;
  deliveryMode: PurchaseDeliveryMode;
  status: PurchaseOrderStatus;
  createdById: string;
  receiverName: string | null;
  signatureDataUrl: string | null;
  photoKeys: string[];
  items: PurchaseOrderItem[];
  receivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type ChecklistItemInput = Pick<PurchaseOrderItem, 'orderedQty' | 'receivedQty' | 'status'>;

export interface ChecklistSummary {
  totalItems: number;
  totalOrderedQty: number;
  totalReceivedQty: number;
  completionRate: number;
  countsByStatus: Record<PurchaseItemStatus, number>;
  hasPending: boolean;
  hasIssues: boolean;
  isFullyComplete: boolean;
}

export interface CloseOrderValidation {
  canClose: boolean;
  reasons: string[];
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

/**
 * Resume el estado del checklist de recepción de una orden de compra.
 */
export const evaluateChecklistSummary = (
  items: readonly ChecklistItemInput[],
): ChecklistSummary => {
  const countsByStatus: Record<PurchaseItemStatus, number> = {
    pendiente: 0,
    completo: 0,
    parcial: 0,
    faltante: 0,
    danado: 0,
  };

  let totalOrderedQty = 0;
  let totalReceivedQty = 0;

  for (const item of items) {
    countsByStatus[item.status] += 1;
    totalOrderedQty += Math.max(0, item.orderedQty);
    totalReceivedQty += Math.max(0, item.receivedQty);
  }

  const totalItems = items.length;
  const completionRate =
    totalOrderedQty > 0 ? round2(Math.min(100, (totalReceivedQty / totalOrderedQty) * 100)) : 0;

  const hasPending = countsByStatus.pendiente > 0;
  const hasIssues =
    countsByStatus.parcial > 0 || countsByStatus.faltante > 0 || countsByStatus.danado > 0;
  const isFullyComplete = totalItems > 0 && countsByStatus.completo === totalItems;

  return {
    totalItems,
    totalOrderedQty: round2(totalOrderedQty),
    totalReceivedQty: round2(totalReceivedQty),
    completionRate,
    countsByStatus,
    hasPending,
    hasIssues,
    isFullyComplete,
  };
};

export type CloseOrderInput = Pick<
  PurchaseOrder,
  'deliveryMode' | 'receiverName' | 'signatureDataUrl' | 'photoKeys'
> & {
  items: readonly ChecklistItemInput[];
};

/**
 * Verifica si una orden de compra cumple los requisitos mínimos para cerrarse en recepción
 * (flujo Compras -> Almacenista / Frente de obra).
 */
export const canClosePurchaseOrder = (order: CloseOrderInput): CloseOrderValidation => {
  const reasons: string[] = [];
  const summary = evaluateChecklistSummary(order.items);

  if (summary.totalItems === 0) {
    reasons.push('La orden debe tener al menos un ítem.');
  }

  if (summary.hasPending) {
    reasons.push('Existen ítems pendientes de verificación en el checklist.');
  }

  if (!order.receiverName || order.receiverName.trim().length === 0) {
    reasons.push('Falta el nombre de quien recibe la orden.');
  }

  if (!order.signatureDataUrl || order.signatureDataUrl.trim().length === 0) {
    reasons.push('Falta la firma digital de recepción.');
  }

  const hasPhotos = order.photoKeys.length > 0;
  if (order.deliveryMode === 'directo_frente' && !hasPhotos) {
    reasons.push('Las entregas directo a frente requieren al menos una foto de evidencia.');
  } else if (summary.hasIssues && !hasPhotos) {
    reasons.push(
      'Las órdenes con novedades (parcial, faltante o dañado) requieren evidencia fotográfica.',
    );
  }

  return {
    canClose: reasons.length === 0,
    reasons,
  };
};
