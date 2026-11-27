import 'server-only';
import type {
  AssetGateway,
  AssetQuery,
  AuthGateway,
  CatalogGateway,
  NewAsset,
} from '@/application/ports/gateways';
import type { AlertsReport } from '@/domain/alert';
import type { Asset } from '@/domain/asset';
import type { Project, Session, User } from '@/domain/catalog';
import type { Movement, MovementType } from '@/domain/movement';
import type { ApiClient } from './api-client';

const toSearch = (query: AssetQuery): string => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
};

export class HttpAssetGateway implements AssetGateway {
  constructor(private readonly api: ApiClient) {}

  list(query: AssetQuery) {
    return this.api<{ items: Asset[]; total: number }>(`/assets${toSearch(query)}`);
  }

  get(id: string) {
    return this.api<{ asset: Asset; allowedMovements: MovementType[] }>(
      `/assets/${encodeURIComponent(id)}`,
    );
  }

  async history(id: string) {
    const { items } = await this.api<{ items: Movement[] }>(
      `/assets/${encodeURIComponent(id)}/movements`,
    );
    return items;
  }

  create(input: NewAsset) {
    return this.api<Asset>('/assets', { method: 'POST', body: JSON.stringify(input) });
  }

  alerts() {
    return this.api<AlertsReport>('/alerts');
  }
}

export class HttpCatalogGateway implements CatalogGateway {
  constructor(private readonly api: ApiClient) {}

  async projects() {
    return (await this.api<{ items: Project[] }>('/projects')).items;
  }

  async users() {
    // El rol cliente no tiene permiso de listar usuarios: degradamos a lista vacía.
    return (await this.api<{ items: User[] }>('/users').catch(() => ({ items: [] }))).items;
  }
}

export class HttpAuthGateway implements AuthGateway {
  constructor(private readonly api: ApiClient) {}

  login(email: string, password: string) {
    return this.api<Session>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }
}
