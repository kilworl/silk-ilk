export const TRANSPORT_VEHICLES = ['moto', 'camioneta', 'camion_grua', 'cama_baja'] as const;
export type TransportVehicle = (typeof TRANSPORT_VEHICLES)[number];

export const DELIVERY_STATUSES = [
  'programado',
  'en_ruta',
  'entregado',
  'retrasado',
  'cancelado',
] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

export const DELIVERY_SLA_STATUSES = ['en_tiempo', 'en_riesgo', 'incumplido'] as const;
export type DeliverySlaStatus = (typeof DELIVERY_SLA_STATUSES)[number];

export interface GpsBreadcrumb {
  latitude: number;
  longitude: number;
  recordedAt: string;
  speedKmh?: number | null;
}

export interface Delivery {
  id: string;
  tenantId: string;
  projectId: string | null;
  purchaseOrderId: string | null;
  vehicleType: TransportVehicle;
  status: DeliveryStatus;
  driverName: string | null;
  driverPhone: string | null;
  originZone: string;
  destinationName: string;
  orderedAt: Date;
  scheduledDispatchAt: Date;
  dispatchedAt: Date | null;
  deliveredAt: Date | null;
  trackingToken: string | null;
  expiresAt: Date | null;
  gpsBreadcrumbs: GpsBreadcrumb[];
  createdAt?: Date;
  updatedAt?: Date;
}

export interface DeliverySlaEvaluation {
  status: DeliverySlaStatus;
  elapsedMinutes: number;
  remainingMinutes: number;
  slaMinutes: number;
  breached: boolean;
}

const MS_PER_MINUTE = 60_000;

const round2 = (value: number): number => Math.round(value * 100) / 100;

/**
 * Evalúa el cumplimiento del SLA logístico en zona Mamonal (meta por defecto <= 60 min).
 */
export const evaluateDeliverySla = (
  delivery: Pick<Delivery, 'dispatchedAt' | 'deliveredAt'>,
  now: Date = new Date(),
  slaMinutes = 60,
): DeliverySlaEvaluation => {
  const targetMinutes = Math.max(1, slaMinutes);

  if (!delivery.dispatchedAt) {
    return {
      status: 'en_tiempo',
      elapsedMinutes: 0,
      remainingMinutes: targetMinutes,
      slaMinutes: targetMinutes,
      breached: false,
    };
  }

  const endAt = delivery.deliveredAt ?? now;
  const elapsedMs = Math.max(0, endAt.getTime() - delivery.dispatchedAt.getTime());
  const elapsedMinutes = round2(elapsedMs / MS_PER_MINUTE);
  const remainingMinutes = round2(targetMinutes - elapsedMinutes);

  if (elapsedMinutes > targetMinutes) {
    return {
      status: 'incumplido',
      elapsedMinutes,
      remainingMinutes,
      slaMinutes: targetMinutes,
      breached: true,
    };
  }

  if (!delivery.deliveredAt && elapsedMinutes >= targetMinutes * 0.75) {
    return {
      status: 'en_riesgo',
      elapsedMinutes,
      remainingMinutes,
      slaMinutes: targetMinutes,
      breached: false,
    };
  }

  return {
    status: 'en_tiempo',
    elapsedMinutes,
    remainingMinutes,
    slaMinutes: targetMinutes,
    breached: false,
  };
};

/**
 * Regla de corte semanal:
 * - Pedidos realizados hasta el jueves 23:59 (UTC) se despachan el próximo lunes.
 * - Pedidos realizados viernes, sábado o domingo se despachan el lunes de la semana siguiente.
 */
export const computeScheduledDispatchDate = (orderedAt: Date): Date => {
  const day = orderedAt.getUTCDay(); // 0=Dom, 1=Lun, 2=Mar, 3=Mié, 4=Jue, 5=Vie, 6=Sáb
  const daysUntilNextMonday = day === 0 ? 1 : 8 - day;
  const isAfterThursdayCutoff = day === 5 || day === 6 || day === 0;
  const daysToAdd = isAfterThursdayCutoff ? daysUntilNextMonday + 7 : daysUntilNextMonday;

  return new Date(
    Date.UTC(
      orderedAt.getUTCFullYear(),
      orderedAt.getUTCMonth(),
      orderedAt.getUTCDate() + daysToAdd,
      0,
      0,
      0,
      0,
    ),
  );
};

/**
 * Valida si el token temporal de seguimiento GPS de un conductor externo es válido y vigente.
 */
export const isTrackingTokenValid = (
  delivery: Pick<Delivery, 'trackingToken' | 'expiresAt'>,
  token: string,
  now: Date = new Date(),
): boolean => {
  const candidate = token.trim();
  if (!delivery.trackingToken || !delivery.expiresAt || candidate.length === 0) {
    return false;
  }

  if (delivery.trackingToken !== candidate) {
    return false;
  }

  return delivery.expiresAt.getTime() > now.getTime();
};
