import { ValidationError } from '../shared/errors.js';
import { isPhotoContentType, type PhotoContentType } from '../movement/photo.js';

export const VIDEO_CONTENT_TYPES = ['video/mp4', 'video/quicktime', 'video/webm'] as const;
export type VideoContentType = (typeof VIDEO_CONTENT_TYPES)[number];

export type MediaContentType = PhotoContentType | VideoContentType;
export type AssetMediaKind = 'photo' | 'video';

export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

export interface AssetMedia {
  id: string;
  assetId: string;
  kind: AssetMediaKind;
  objectKey: string;
  contentType: string;
  caption: string | null;
  uploadedById: string;
  uploadedByName: string;
  createdAt: Date;
}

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

const VIDEO_EXT: Record<VideoContentType, string> = {
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
};

const MEDIA_KEY_PATTERN =
  /^(evidence|media)\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp|mp4|mov|webm)$/i;

export const isVideoContentType = (value: string): value is VideoContentType =>
  (VIDEO_CONTENT_TYPES as readonly string[]).includes(value);

export const buildVideoKey = (
  actorId: string,
  fileId: string,
  contentType: VideoContentType,
): string => `media/${actorId}/${fileId}.${VIDEO_EXT[contentType]}`;

export const assertVideoSize = (byteSize: number): void => {
  if (!Number.isInteger(byteSize) || byteSize < 1) {
    throw new ValidationError('El video está vacío.');
  }
  if (byteSize > MAX_VIDEO_BYTES) {
    throw new ValidationError('El video no puede superar los 50 MB.');
  }
};

export const kindFromContentType = (contentType: string): AssetMediaKind => {
  if (isVideoContentType(contentType)) return 'video';
  if (isPhotoContentType(contentType)) return 'photo';
  throw new ValidationError('Solo se aceptan fotos (JPEG, PNG, WebP) o videos (MP4, MOV, WebM).');
};

export const assertMediaKey = (key: string): void => {
  if (!MEDIA_KEY_PATTERN.test(key)) {
    throw new ValidationError('La clave del archivo multimedia no es válida.');
  }
};
