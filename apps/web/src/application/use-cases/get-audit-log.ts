import type { AuditQuery, AuditGateway } from '../ports/gateways';

export const AUDIT_PAGE_SIZE = 30;

export const getAuditLog = async (
  deps: { audit: AuditGateway },
  query: Omit<AuditQuery, 'limit'> & { page?: number },
) => {
  const { page: requested, ...filter } = query;
  const page = Math.max(requested ?? 1, 1);
  const result = await deps.audit.list({
    ...filter,
    limit: AUDIT_PAGE_SIZE,
    offset: (page - 1) * AUDIT_PAGE_SIZE,
  });
  return {
    ...result,
    page,
    pages: Math.max(Math.ceil(result.total / AUDIT_PAGE_SIZE), 1),
  };
};
