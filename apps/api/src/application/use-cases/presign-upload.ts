import {
  assertPhotoSize,
  buildObjectKey,
  isPhotoContentType,
  type PhotoContentType,
} from '../../domain/movement/photo.js';
import { ValidationError } from '../../domain/shared/errors.js';
import type { Actor, IdGenerator, ObjectStorage, PresignedUpload } from '../ports/services.js';
import { authorize } from './authorize.js';

export class PresignUploadUseCase {
  constructor(
    private readonly storage: ObjectStorage,
    private readonly ids: IdGenerator,
  ) {}

  async execute(
    actor: Actor,
    input: { contentType: string; byteSize: number },
  ): Promise<PresignedUpload> {
    authorize(actor, 'movement:create');
    if (!isPhotoContentType(input.contentType)) {
      throw new ValidationError('Solo se aceptan fotos JPEG, PNG o WebP.');
    }
    assertPhotoSize(input.byteSize);
    const key = buildObjectKey(actor.id, this.ids.next(), input.contentType as PhotoContentType);
    return this.storage.presignUpload({
      key,
      contentType: input.contentType,
      byteSize: input.byteSize,
    });
  }
}
