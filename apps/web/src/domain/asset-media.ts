export type AssetMediaKind = 'photo' | 'video';

export interface AssetMediaView {
  id: string;
  assetId: string;
  kind: AssetMediaKind;
  objectKey: string;
  url: string;
  contentType: string;
  caption: string | null;
  uploadedByName: string;
  createdAt: string;
}
