import { NextRequest } from 'next/server';
import { canExport } from '@/domain/catalog';
import { getContainer, withSessionGuard } from '@/infrastructure/container';

export async function GET(request: NextRequest, context: RouteContext<'/api/export/activos/[id]'>) {
  const { id } = await context.params;
  const container = await getContainer();
  if (!canExport(container.session.user.role)) {
    return new Response('Sin permiso para exportar.', { status: 403 });
  }
  const format = request.nextUrl.searchParams.get('format') === 'pdf' ? 'pdf' : 'xlsx';
  const file = await withSessionGuard(() => container.assets.exportHistory(id, format));
  return new Response(file.body, {
    headers: {
      'content-type': file.contentType,
      'content-disposition': `attachment; filename="${file.filename}"`,
    },
  });
}
