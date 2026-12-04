import 'server-only';
import { AppError } from '@/domain/errors';
import { redirect } from 'next/navigation';
import { requireSession } from './auth/session';
import { createApiClient } from './http/api-client';
import {
  HttpAssetGateway,
  HttpAuditGateway,
  HttpAuthGateway,
  HttpCatalogGateway,
  HttpMovementTypeGateway,
} from './http/http-gateways';
import { qrcodeEncoder } from './qr/qrcode-encoder';

/** Composition root del servidor: entrega adaptadores autenticados a los casos de uso. */
export const getContainer = async () => {
  const session = await requireSession();
  const api = createApiClient(session.token);
  return {
    session,
    assets: new HttpAssetGateway(api),
    catalog: new HttpCatalogGateway(api),
    audit: new HttpAuditGateway(api),
    movementTypes: new HttpMovementTypeGateway(api),
    qr: qrcodeEncoder,
  };
};

export const authGateway = () => new HttpAuthGateway(createApiClient());

/** Si la API responde 401 (token vencido), vuelve al login en vez de mostrar un error. */
export const withSessionGuard = async <T>(work: () => Promise<T>): Promise<T> => {
  try {
    return await work();
  } catch (error) {
    if (error instanceof AppError && error.isUnauthorized) redirect('/login?expired=1');
    throw error;
  }
};
