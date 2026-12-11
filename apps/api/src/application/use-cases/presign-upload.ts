import { assertVideoSize, buildVideoKey, isVideoContentType } from '../../domain/asset/media.js';
import {
  assertModel3dSize,
  buildModel3dKey,
  isModel3dContentType,
} from '../../domain/asset/model-3d.js';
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
    if (isVideoContentType(input.contentType)) {
      assertVideoSize(input.byteSize);
      const key = buildVideoKey(actor.id, this.ids.next(), input.contentType);
      return this.storage.presignUpload({
        key,
        contentType: input.contentType,
        byteSize: input.byteSize,
      });
    }
    if (isModel3dContentType(input.contentType)) {
      assertModel3dSize(input.byteSize);
      const key = buildModel3dKey(actor.id, this.ids.next());
      return this.storage.presignUpload({
        key,
        contentType: input.contentType,
        byteSize: input.byteSize,
      });
    }
    if (!isPhotoContentType(input.contentType)) {
      throw new ValidationError(
        'Solo se aceptan fotos (JPEG, PNG, WebP) o videos (MP4, MOV, WebM).',
      );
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
