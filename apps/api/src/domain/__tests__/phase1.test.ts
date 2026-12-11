import { describe, expect, it } from 'vitest';
import {
  calculateBillableHours,
  calculateRentalCost,
  getRentalAlertStatus,
  type RentalBillingInput,
} from '../rental/rental.js';
import {
  canClosePurchaseOrder,
  evaluateChecklistSummary,
  type ChecklistItemInput,
} from '../purchase/purchase-order.js';
import {
  findReusableLeftovers,
  getExpirationStatus,
  type MaterialBatch,
} from '../material/material-batch.js';
import {
  computeScheduledDispatchDate,
  evaluateDeliverySla,
  isTrackingTokenValid,
} from '../delivery/delivery-tracking.js';

describe('Phase 1 Domain — Rental', () => {
  const startedAt = new Date('2026-06-01T08:00:00.000Z');

  it('returns 0 billable hours and 0 cost for owned equipment (propio)', () => {
    const owned: RentalBillingInput = {
      ownershipType: 'propio',
      hourlyRate: 120_000,
      minHours: 4,
      maxHours: 8,
      startedAt,
      returnedAt: null,
    };
    const now = new Date('2026-06-01T14:00:00.000Z');

    expect(calculateBillableHours(owned, now)).toBe(0);
    expect(calculateRentalCost(owned, now)).toBe(0);
    expect(getRentalAlertStatus(owned, now)).toMatchObject({
      level: 'ok',
      reason: 'none',
      billableHours: 0,
    });
  });

  it('enforces minHours when actual elapsed hours are lower', () => {
    const rental: RentalBillingInput = {
      ownershipType: 'alquilado',
      hourlyRate: 85_000,
      minHours: 4,
      maxHours: 10,
      startedAt,
      returnedAt: new Date('2026-06-01T09:30:00.000Z'), // 1.5h
    };

    expect(calculateBillableHours(rental)).toBe(4);
    expect(calculateRentalCost(rental)).toBe(340_000);
  });

  it('calculates actual elapsed hours and cost when exceeding minHours', () => {
    const rental: RentalBillingInput = {
      ownershipType: 'alquilado',
      hourlyRate: 50_000,
      minHours: 4,
      maxHours: 12,
      startedAt,
      returnedAt: null,
    };
    const now = new Date('2026-06-01T14:30:00.000Z'); // 6.5h

    expect(calculateBillableHours(rental, now)).toBe(6.5);
    expect(calculateRentalCost(rental, now)).toBe(325_000);
  });

  it('flags warning when approaching maxHours and critical when exceeding maxHours', () => {
    const rental: RentalBillingInput = {
      ownershipType: 'alquilado',
      hourlyRate: 100_000,
      minHours: 4,
      maxHours: 10,
      startedAt,
      returnedAt: null,
    };

    // 8.5h elapsed -> 85% of maxHours (warning)
    const approachingNow = new Date('2026-06-01T16:30:00.000Z');
    expect(getRentalAlertStatus(rental, approachingNow)).toMatchObject({
      level: 'warning',
      reason: 'approaching_max_hours',
      elapsedHours: 8.5,
      remainingHours: 1.5,
      isReturned: false,
    });

    // 11h elapsed, still unreturned -> critical unreturned_overdue
    const overdueNow = new Date('2026-06-01T19:00:00.000Z');
    expect(getRentalAlertStatus(rental, overdueNow)).toMatchObject({
      level: 'critical',
      reason: 'unreturned_overdue',
      elapsedHours: 11,
      remainingHours: -1,
      isReturned: false,
    });

    // Returned after 11h -> critical exceeded_max_hours
    const returnedLate: RentalBillingInput = { ...rental, returnedAt: overdueNow };
    expect(getRentalAlertStatus(returnedLate, overdueNow)).toMatchObject({
      level: 'critical',
      reason: 'exceeded_max_hours',
      isReturned: true,
    });
  });

  it('flags warning for unreturned equipment without maxHours once minHours is exceeded', () => {
    const openRental: RentalBillingInput = {
      ownershipType: 'alquilado',
      hourlyRate: 40_000,
      minHours: 4,
      maxHours: null,
      startedAt,
      returnedAt: null,
    };
    const now = new Date('2026-06-01T14:00:00.000Z'); // 6h

    expect(getRentalAlertStatus(openRental, now)).toMatchObject({
      level: 'warning',
      reason: 'unreturned_overdue',
      remainingHours: null,
    });
  });
});

describe('Phase 1 Domain — Purchase Order', () => {
  it('evaluates checklist summary accurately', () => {
    const items: ChecklistItemInput[] = [
      { orderedQty: 10, receivedQty: 10, status: 'completo' },
      { orderedQty: 5, receivedQty: 3, status: 'parcial' },
      { orderedQty: 5, receivedQty: 0, status: 'faltante' },
    ];

    const summary = evaluateChecklistSummary(items);
    expect(summary).toEqual({
      totalItems: 3,
      totalOrderedQty: 20,
      totalReceivedQty: 13,
      completionRate: 65,
      countsByStatus: {
        pendiente: 0,
        completo: 1,
        parcial: 1,
        faltante: 1,
        danado: 0,
      },
      hasPending: false,
      hasIssues: true,
      isFullyComplete: false,
    });
  });

  it('blocks closing when pending items, signature, receiver, or required photos are missing', () => {
    const validation = canClosePurchaseOrder({
      deliveryMode: 'directo_frente',
      receiverName: '   ',
      signatureDataUrl: null,
      photoKeys: [],
      items: [{ orderedQty: 10, receivedQty: 0, status: 'pendiente' }],
    });

    expect(validation.canClose).toBe(false);
    expect(validation.reasons).toHaveLength(4);
  });

  it('allows closing directo_frente when checklist, receiver, signature, and photo are present', () => {
    const validation = canClosePurchaseOrder({
      deliveryMode: 'directo_frente',
      receiverName: 'Carlos Pérez',
      signatureDataUrl: 'data:image/png;base64,AAA',
      photoKeys: ['po/123/foto-1.jpg'],
      items: [
        { orderedQty: 10, receivedQty: 10, status: 'completo' },
        { orderedQty: 4, receivedQty: 3, status: 'danado' },
      ],
    });

    expect(validation).toEqual({ canClose: true, reasons: [] });
  });

  it('allows closing bodega delivery without photos when all items are completo', () => {
    const validation = canClosePurchaseOrder({
      deliveryMode: 'bodega',
      receiverName: 'Ana Gómez',
      signatureDataUrl: 'data:image/png;base64,BBB',
      photoKeys: [],
      items: [{ orderedQty: 20, receivedQty: 20, status: 'completo' }],
    });

    expect(validation).toEqual({ canClose: true, reasons: [] });
  });
});

describe('Phase 1 Domain — Material Batches & Leftovers', () => {
  const now = new Date('2026-06-01T12:00:00.000Z');

  it('classifies expiration statuses correctly (vigente, por_vencer, vencido)', () => {
    expect(getExpirationStatus({ expiresAt: null }, now)).toBe('vigente');
    expect(getExpirationStatus({ expiresAt: new Date('2026-08-15T00:00:00.000Z') }, now, 30)).toBe(
      'vigente',
    );
    expect(getExpirationStatus({ expiresAt: new Date('2026-06-20T00:00:00.000Z') }, now, 30)).toBe(
      'por_vencer',
    );
    expect(getExpirationStatus({ expiresAt: new Date('2026-05-31T23:59:59.000Z') }, now, 30)).toBe(
      'vencido',
    );
  });

  it('finds reusable leftovers excluding expired/empty batches and sorting by FEFO', () => {
    const makeBatch = (overrides: Partial<MaterialBatch>): MaterialBatch => ({
      id: 'b-default',
      tenantId: 't-1',
      materialCode: 'CEM-GRIS',
      materialName: 'Cemento Gris 50kg',
      lotNumber: 'L01',
      manufacturedAt: new Date('2026-01-01T00:00:00.000Z'),
      expiresAt: new Date('2026-09-01T00:00:00.000Z'),
      quantity: 50,
      remainingQuantity: 10,
      unit: 'bultos',
      containerCode: 'CONT-01',
      projectId: 'proj-1',
      observations: null,
      ...overrides,
    });

    const batches: MaterialBatch[] = [
      makeBatch({ id: 'expired', expiresAt: new Date('2026-05-01T00:00:00.000Z') }),
      makeBatch({ id: 'empty', remainingQuantity: 0 }),
      makeBatch({ id: 'other-material', materialCode: 'ARENA-01' }),
      makeBatch({ id: 'no-expiry', expiresAt: null, remainingQuantity: 25 }),
      makeBatch({ id: 'later', expiresAt: new Date('2026-08-01T00:00:00.000Z') }),
      makeBatch({ id: 'soonest', expiresAt: new Date('2026-06-15T00:00:00.000Z') }),
    ];

    const leftovers = findReusableLeftovers(batches, 'cem-gris', now);
    expect(leftovers.map((b) => b.id)).toEqual(['soonest', 'later', 'no-expiry']);
  });
});

describe('Phase 1 Domain — Delivery Tracking & Logistics', () => {
  it('evaluates Mamonal 60-min SLA (en_tiempo, en_riesgo, incumplido)', () => {
    const dispatchedAt = new Date('2026-06-01T10:00:00.000Z');

    // 30 min elapsed -> en_tiempo
    expect(
      evaluateDeliverySla(
        { dispatchedAt, deliveredAt: null },
        new Date('2026-06-01T10:30:00.000Z'),
      ),
    ).toMatchObject({
      status: 'en_tiempo',
      elapsedMinutes: 30,
      remainingMinutes: 30,
      breached: false,
    });

    // 50 min elapsed, not delivered -> en_riesgo (>= 75% of 60m)
    expect(
      evaluateDeliverySla(
        { dispatchedAt, deliveredAt: null },
        new Date('2026-06-01T10:50:00.000Z'),
      ),
    ).toMatchObject({
      status: 'en_riesgo',
      elapsedMinutes: 50,
      remainingMinutes: 10,
      breached: false,
    });

    // 65 min elapsed -> incumplido
    expect(
      evaluateDeliverySla(
        { dispatchedAt, deliveredAt: new Date('2026-06-01T11:05:00.000Z') },
        new Date('2026-06-01T11:10:00.000Z'),
      ),
    ).toMatchObject({
      status: 'incumplido',
      elapsedMinutes: 65,
      remainingMinutes: -5,
      breached: true,
    });
  });

  it('applies weekly Thursday cutoff rule to compute Monday dispatch date', () => {
    // Mon 2026-06-01 -> Mon 2026-06-08
    expect(computeScheduledDispatchDate(new Date('2026-06-01T10:00:00.000Z')).toISOString()).toBe(
      '2026-06-08T00:00:00.000Z',
    );
    // Thu 2026-06-04 23:59 -> Mon 2026-06-08
    expect(computeScheduledDispatchDate(new Date('2026-06-04T23:59:59.000Z')).toISOString()).toBe(
      '2026-06-08T00:00:00.000Z',
    );
    // Fri 2026-06-05 00:01 -> Mon 2026-06-15 (following week)
    expect(computeScheduledDispatchDate(new Date('2026-06-05T00:01:00.000Z')).toISOString()).toBe(
      '2026-06-15T00:00:00.000Z',
    );
    // Sat 2026-06-06 -> Mon 2026-06-15
    expect(computeScheduledDispatchDate(new Date('2026-06-06T12:00:00.000Z')).toISOString()).toBe(
      '2026-06-15T00:00:00.000Z',
    );
    // Sun 2026-06-07 -> Mon 2026-06-15
    expect(computeScheduledDispatchDate(new Date('2026-06-07T18:00:00.000Z')).toISOString()).toBe(
      '2026-06-15T00:00:00.000Z',
    );
  });

  it('validates temporary external driver tracking tokens', () => {
    const now = new Date('2026-06-01T12:00:00.000Z');
    const delivery = {
      trackingToken: 'drv_abc123',
      expiresAt: new Date('2026-06-01T14:00:00.000Z'),
    };

    expect(isTrackingTokenValid(delivery, 'drv_abc123', now)).toBe(true);
    expect(isTrackingTokenValid(delivery, 'wrong_token', now)).toBe(false);
    expect(isTrackingTokenValid(delivery, 'drv_abc123', new Date('2026-06-01T14:00:01.000Z'))).toBe(
      false,
    );
  });
});
