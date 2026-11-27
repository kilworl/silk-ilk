import type { AlertsReport } from '@/domain/alert';
import type { Asset, AssetStatus, AssetType } from '@/domain/asset';
import type { Project, Session, User } from '@/domain/catalog';
import type { Movement, MovementType } from '@/domain/movement';

export interface AssetQuery {
  status?: AssetStatus;
  type?: AssetType;
  projectId?: string;
  q?: string;
  limit?: number;
  offset?: number;
}

export interface NewAsset {
  type: AssetType;
  name: string;
  brand?: string;
  serial?: string;
  location?: string;
}

export interface AssetGateway {
  list(query: AssetQuery): Promise<{ items: Asset[]; total: number }>;
  get(id: string): Promise<{ asset: Asset; allowedMovements: MovementType[] }>;
  history(id: string): Promise<Movement[]>;
  create(input: NewAsset): Promise<Asset>;
  alerts(): Promise<AlertsReport>;
}

export interface CatalogGateway {
  projects(): Promise<Project[]>;
  users(): Promise<User[]>;
}

export interface AuthGateway {
  login(email: string, password: string): Promise<Session>;
}

/** Codificador de QR desacoplado de la librería concreta. */
export interface QrEncoder {
  toSvg(payload: string): Promise<string>;
}
