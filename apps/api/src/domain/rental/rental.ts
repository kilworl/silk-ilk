export const OWNERSHIP_TYPES = ['propio', 'alquilado'] as const;
export type OwnershipType = (typeof OWNERSHIP_TYPES)[number];

export const RENTAL_ALERT_LEVELS = ['ok', 'warning', 'critical'] as const;
export type RentalAlertLevel = (typeof RENTAL_ALERT_LEVELS)[number];

export const RENTAL_ALERT_REASONS = [
  'none',
  'approaching_max_hours',
  'exceeded_max_hours',
  'unreturned_overdue',
] as const;
export type RentalAlertReason = (typeof RENTAL_ALERT_REASONS)[number];

export interface AssetRental {
  id: string;
  tenantId: string;
  assetId: string;
  ownershipType: OwnershipType;
  providerName: string | null;
  hourlyRate: number;
  minHours: number;
  maxHours: number | null;
  startedAt: Date;
  returnedAt: Date | null;
  notes?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type RentalBillingInput = Pick<
  AssetRental,
  'ownershipType' | 'hourlyRate' | 'minHours' | 'maxHours' | 'startedAt' | 'returnedAt'
>;

export interface RentalAlertStatus {
  level: RentalAlertLevel;
  reason: RentalAlertReason;
  elapsedHours: number;
  billableHours: number;
  remainingHours: number | null;
  isReturned: boolean;
}

const MS_PER_HOUR = 3_600_000;

const round2 = (value: number): number => Math.round(value * 100) / 100;

const calculateElapsedHours = (startedAt: Date, endAt: Date): number => {
  const diffMs = endAt.getTime() - startedAt.getTime();
  if (diffMs <= 0) return 0;
  return diffMs / MS_PER_HOUR;
};

/**
 * Calcula las horas facturables de un equipo alquilado aplicando el mínimo contractual (`minHours`).
 * Los activos propios (`propio`) siempre devuelven 0 horas facturables.
 */
export const calculateBillableHours = (
  rental: RentalBillingInput,
  now: Date = new Date(),
): number => {
  if (rental.ownershipType === 'propio') return 0;

  const endAt = rental.returnedAt ?? now;
  const elapsed = calculateElapsedHours(rental.startedAt, endAt);
  if (elapsed <= 0) return 0;

  const minHours = Math.max(0, rental.minHours);
  return round2(Math.max(elapsed, minHours));
};

/**
 * Calcula el costo acumulado de alquiler según tarifa por hora y horas facturables.
 */
export const calculateRentalCost = (rental: RentalBillingInput, now: Date = new Date()): number => {
  if (rental.ownershipType === 'propio') return 0;
  const billableHours = calculateBillableHours(rental, now);
  const rate = Math.max(0, rental.hourlyRate);
  return round2(billableHours * rate);
};

/**
 * Evalúa el estado de alerta de un equipo alquilado:
 * - `critical` (`unreturned_overdue`): supera `maxHours` y aún no ha sido devuelto.
 * - `critical` (`exceeded_max_hours`): fue devuelto habiendo superado `maxHours`.
 * - `warning` (`approaching_max_hours`): activo sin devolver que alcanzó el umbral de advertencia de `maxHours`.
 * - `warning` (`unreturned_overdue`): sin `maxHours` definido, pero sin devolver tras superar `minHours`.
 * - `ok` (`none`): dentro de parámetros o activo propio.
 */
export const getRentalAlertStatus = (
  rental: RentalBillingInput,
  now: Date = new Date(),
  warningThresholdRatio = 0.8,
): RentalAlertStatus => {
  const isReturned = rental.returnedAt !== null;

  if (rental.ownershipType === 'propio') {
    return {
      level: 'ok',
      reason: 'none',
      elapsedHours: 0,
      billableHours: 0,
      remainingHours: null,
      isReturned,
    };
  }

  const endAt = rental.returnedAt ?? now;
  const elapsedHours = round2(calculateElapsedHours(rental.startedAt, endAt));
  const billableHours = calculateBillableHours(rental, now);

  if (rental.maxHours !== null && rental.maxHours > 0) {
    const remainingHours = round2(rental.maxHours - elapsedHours);

    if (elapsedHours > rental.maxHours) {
      return {
        level: 'critical',
        reason: isReturned ? 'exceeded_max_hours' : 'unreturned_overdue',
        elapsedHours,
        billableHours,
        remainingHours,
        isReturned,
      };
    }

    if (!isReturned && elapsedHours >= rental.maxHours * warningThresholdRatio) {
      return {
        level: 'warning',
        reason: 'approaching_max_hours',
        elapsedHours,
        billableHours,
        remainingHours,
        isReturned,
      };
    }

    return {
      level: 'ok',
      reason: 'none',
      elapsedHours,
      billableHours,
      remainingHours,
      isReturned,
    };
  }

  if (!isReturned && rental.minHours > 0 && elapsedHours > rental.minHours) {
    return {
      level: 'warning',
      reason: 'unreturned_overdue',
      elapsedHours,
      billableHours,
      remainingHours: null,
      isReturned,
    };
  }

  return {
    level: 'ok',
    reason: 'none',
    elapsedHours,
    billableHours,
    remainingHours: null,
    isReturned,
  };
};
