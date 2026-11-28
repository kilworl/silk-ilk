import { canManageAssets } from '@/domain/catalog';
import { getContainer, withSessionGuard } from '@/infrastructure/container';

export async function GET() {
  const container = await getContainer();
  if (!canManageAssets(container.session.user.role)) {
    return new Response('Sin permiso para la carga masiva.', { status: 403 });
  }
  const file = await withSessionGuard(() => container.assets.importTemplate());
  return new Response(file.body, {
    headers: {
      'content-type': file.contentType,
      'content-disposition': `attachment; filename="${file.filename}"`,
    },
  });
}
