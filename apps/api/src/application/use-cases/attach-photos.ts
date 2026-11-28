import {
  assertPhotoKeys,
  thumbKeyFor,
  type MovementPhoto,
  type PhotoContentType,
} from '../../domain/movement/photo.js';
import { ValidationError } from '../../domain/shared/errors.js';
import type { IdGenerator, ImageProcessor, ObjectStorage } from '../ports/services.js';

/** Valida que los objetos existan y genera la miniatura si aún no está. */
export const resolvePhotos = async (
  keys: string[],
  movementId: string,
  actorId: string,
  deps: { storage: ObjectStorage; images: ImageProcessor; ids: IdGenerator },
): Promise<MovementPhoto[]> => {
  const unique = assertPhotoKeys(keys, actorId);
  const photos: MovementPhoto[] = [];
  for (const objectKey of unique) {
    const object = await deps.storage.getObject(objectKey);
    if (!object)
      throw new ValidationError('La evidencia no se terminó de subir. Vuelve a intentarlo.');
    const thumbKey = thumbKeyFor(objectKey);
    if (!(await deps.storage.exists(thumbKey))) {
      const thumb = await deps.images.thumbnail(object.body);
      await deps.storage.putObject(thumbKey, thumb.body, thumb.contentType);
    }
    photos.push({
      id: deps.ids.next(),
      movementId,
      objectKey,
      thumbKey,
      contentType: object.contentType as PhotoContentType,
      byteSize: object.body.length,
    });
  }
  return photos;
};
