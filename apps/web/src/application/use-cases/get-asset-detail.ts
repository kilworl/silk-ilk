import { assetQrPayload, type Asset } from '@/domain/asset';
import {
  MOVEMENT_LABEL,
  wasRegisteredOffline,
  type Movement,
  type MovementType,
} from '@/domain/movement';
import type { AssetGateway, CatalogGateway, QrEncoder } from '../ports/gateways';
import { buildLookup } from './lookup';

export interface TimelineEntry {
  id: string;
  label: string;
  type: MovementType;
  occurredAt: string;
  project: string | null;
  responsible: string | null;
  performedBy: string;
  location: string | null;
  coordinates: { lat: number; lng: number } | null;
  notes: string | null;
  offline: boolean;
  photos: Movement['photos'];
}

export interface AssetDetail {
  asset: Asset;
  projectName: string | null;
  responsibleName: string | null;
  allowedMovements: MovementType[];
  timeline: TimelineEntry[];
  qrSvg: string;
}

export const toTimeline = (
  movements: Movement[],
  lookup: ReturnType<typeof buildLookup>,
): TimelineEntry[] =>
  movements.map((m) => ({
    id: m.id,
    label: MOVEMENT_LABEL[m.type],
    type: m.type,
    occurredAt: m.occurredAt,
    project: lookup.project(m.toProjectId ?? m.fromProjectId)?.name ?? null,
    responsible: lookup.user(m.responsibleId)?.name ?? null,
    performedBy: lookup.user(m.performedById)?.name ?? 'Usuario desconocido',
    location: m.location,
    coordinates:
      m.latitude !== null && m.longitude !== null ? { lat: m.latitude, lng: m.longitude } : null,
    notes: m.notes,
    offline: wasRegisteredOffline(m),
    photos: m.photos ?? [],
  }));

export const getAssetDetail = async (
  deps: { assets: AssetGateway; catalog: CatalogGateway; qr: QrEncoder },
  id: string,
): Promise<AssetDetail> => {
  const [{ asset, allowedMovements }, movements, projects, users] = await Promise.all([
    deps.assets.get(id),
    deps.assets.history(id),
    deps.catalog.projects(),
    deps.catalog.users(),
  ]);
  const lookup = buildLookup(projects, users);
  return {
    asset,
    allowedMovements,
    projectName: lookup.project(asset.currentProjectId)?.name ?? null,
    responsibleName: lookup.user(asset.currentResponsibleId)?.name ?? null,
    timeline: toTimeline(movements, lookup),
    qrSvg: await deps.qr.toSvg(assetQrPayload(asset.code)),
  };
};
