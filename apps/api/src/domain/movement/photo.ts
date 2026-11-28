import { ValidationError } from '../shared/errors.js';

export const PHOTO_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type PhotoContentType = (typeof PHOTO_CONTENT_TYPES)[number];

export const MAX_PHOTOS_PER_MOVEMENT = 5;
export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
export const THUMB_MAX_EDGE = 400;

export interface MovementPhoto {
  id: string;
  movementId: string;
  objectKey: string;
  thumbKey: string;
  contentType: PhotoContentType;
  byteSize: number;
}

const EXT: Record<PhotoContentType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const KEY_PATTERN = /^evidence\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/i;

export const isPhotoContentType = (value: string): value is PhotoContentType =>
  (PHOTO_CONTENT_TYPES as readonly string[]).includes(value);

export const extensionFor = (contentType: PhotoContentType): string => EXT[contentType];

/** Clave de objeto: `evidence/<usuario>/<archivo>.<ext>`. El dueño queda en la ruta. */
export const buildObjectKey = (
  actorId: string,
  fileId: string,
  contentType: PhotoContentType,
): string => `evidence/${actorId}/${fileId}.${EXT[contentType]}`;

export const thumbKeyFor = (objectKey: string): string =>
  objectKey.replace(/\.(jpg|png|webp)$/i, '.thumb.jpg');

export const assertPhotoSize = (byteSize: number): void => {
  if (!Number.isInteger(byteSize) || byteSize < 1) {
    throw new ValidationError('El archivo de evidencia está vacío.');
  }
  if (byteSize > MAX_PHOTO_BYTES) {
    throw new ValidationError('La evidencia no puede superar los 8 MB.');
  }
};

/**
 * La clave debe tener el formato de SILK y pertenecer al usuario que la sube.
 * Así nadie puede asociar al movimiento un archivo de otra persona.
 */
export const assertOwnedObjectKey = (key: string, actorId: string): void => {
  if (!KEY_PATTERN.test(key) || !key.startsWith(`evidence/${actorId}/`)) {
    throw new ValidationError('La evidencia no es válida o no te pertenece.');
  }
};

export const assertPhotoKeys = (keys: string[], actorId: string): string[] => {
  if (keys.length > MAX_PHOTOS_PER_MOVEMENT) {
    throw new ValidationError(`Puedes adjuntar como máximo ${MAX_PHOTOS_PER_MOVEMENT} fotos.`);
  }
  const unique = [...new Set(keys)];
  for (const key of unique) assertOwnedObjectKey(key, actorId);
  return unique;
};
