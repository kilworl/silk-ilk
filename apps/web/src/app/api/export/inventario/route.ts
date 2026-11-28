import { NextRequest } from 'next/server';
import { isAssetStatus, isAssetType } from '@/domain/asset';
import { canExport } from '@/domain/catalog';
import { getContainer, withSessionGuard } from '@/infrastructure/container';

export async function GET(request: NextRequest) {
  const container = await getContainer();
  if (!canExport(container.session.user.role)) {
    return new Response('Sin permiso para exportar.', { status: 403 });
  }
  const q = request.nextUrl.searchParams;
  const statusValue = q.get('status');
  const typeValue = q.get('type');
  const file = await withSessionGuard(() =>
    container.assets.exportInventory({
      format: q.get('format') === 'pdf' ? 'pdf' : 'xlsx',
      q: q.get('q') || undefined,
      status: isAssetStatus(statusValue) ? statusValue : undefined,
      type: isAssetType(typeValue) ? typeValue : undefined,
      projectId: q.get('projectId') || undefined,
    }),
  );
  return new Response(file.body, {
    headers: {
      'content-type': file.contentType,
      'content-disposition': `attachment; filename="${file.filename}"`,
    },
  });
}
