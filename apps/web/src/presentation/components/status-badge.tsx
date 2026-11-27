import { ASSET_STATUS_LABEL, ASSET_STATUS_TONE, type AssetStatus } from '@/domain/asset';
import { Badge } from './badge';

export function StatusBadge({ status }: { status: AssetStatus }) {
  return <Badge tone={ASSET_STATUS_TONE[status]}>{ASSET_STATUS_LABEL[status]}</Badge>;
}
