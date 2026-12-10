import { ValidationError } from '../shared/errors.js';

export const MODEL_3D_CONTENT_TYPES = ['model/gltf-binary'] as const;
export type Model3dContentType = (typeof MODEL_3D_CONTENT_TYPES)[number];

export const MAX_MODEL_3D_BYTES = 25 * 1024 * 1024;

export interface AssetModel3d {
  assetId: string;
  objectKey: string;
  uploadedById: string;
  uploadedByName: string;
  updatedAt: Date;
}

export interface AssetModel3dView {
  assetId: string;
  objectKey: string;
  url: string;
  uploadedByName: string;
  updatedAt: string;
}

const MODEL_KEY_PATTERN = /^models3d\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.glb$/i;

export const isModel3dContentType = (value: string): value is Model3dContentType =>
  (MODEL_3D_CONTENT_TYPES as readonly string[]).includes(value);

export const buildModel3dKey = (actorId: string, fileId: string): string =>
  `models3d/${actorId}/${fileId}.glb`;

export const assertModel3dSize = (byteSize: number): void => {
  if (!Number.isInteger(byteSize) || byteSize < 1) {
    throw new ValidationError('El archivo 3D está vacío.');
  }
  if (byteSize > MAX_MODEL_3D_BYTES) {
    throw new ValidationError('El modelo 3D (.glb) no puede superar los 25 MB.');
  }
};

export const assertModel3dKey = (key: string): void => {
  if (!MODEL_KEY_PATTERN.test(key)) {
    throw new ValidationError('La clave del modelo 3D no es válida.');
  }
};
