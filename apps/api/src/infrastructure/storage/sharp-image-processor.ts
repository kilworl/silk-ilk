import sharp from 'sharp';
import type { ImageProcessor } from '../../application/ports/services.js';
import { THUMB_MAX_EDGE } from '../../domain/movement/photo.js';

export class SharpImageProcessor implements ImageProcessor {
  async thumbnail(input: Buffer): Promise<{ body: Buffer; contentType: 'image/jpeg' }> {
    const body = await sharp(input)
      .rotate()
      .resize(THUMB_MAX_EDGE, THUMB_MAX_EDGE, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 70 })
      .toBuffer();
    return { body, contentType: 'image/jpeg' };
  }
}
