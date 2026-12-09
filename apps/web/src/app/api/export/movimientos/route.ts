import { NextRequest } from 'next/server';
import { canExport } from '@/domain/catalog';
import { MOVEMENT_CODE_PATTERN } from '@/domain/movement';
import { getContainer, withSessionGuard } from '@/infrastructure/container';

export async function GET(request: NextRequest) {
  const container = await getContainer();
  if (!canExport(container.session.user.role)) {
    return new Response('Sin permiso para exportar.', { status: 403 });
  }
  const q = request.nextUrl.searchParams;
  const type = q.get('type');
  const file = await withSessionGuard(() =>
    container.assets.exportMovements({
      format: q.get('format') === 'pdf' ? 'pdf' : 'xlsx',
      type: type && MOVEMENT_CODE_PATTERN.test(type) ? type : undefined,
      projectId: q.get('projectId') || undefined,
      from: q.get('from') || undefined,
      to: q.get('to') || undefined,
    }),
  );
  return new Response(file.body, {
    headers: {
      'content-type': file.contentType,
      'content-disposition': `attachment; filename="${file.filename}"`,
    },
  });
}
