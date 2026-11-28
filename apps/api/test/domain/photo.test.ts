import { describe, expect, it } from 'vitest';
import {
  assertOwnedObjectKey,
  assertPhotoKeys,
  assertPhotoSize,
  buildObjectKey,
  MAX_PHOTO_BYTES,
  thumbKeyFor,
} from '../../src/domain/movement/photo.js';
import { ValidationError } from '../../src/domain/shared/errors.js';

const actor = '11111111-1111-4111-8111-111111111111';
const file = '22222222-2222-4222-8222-222222222222';

describe('evidencias', () => {
  it('arma la clave con el dueño en la ruta', () => {
    const key = buildObjectKey(actor, file, 'image/jpeg');
    expect(key).toBe(`evidence/${actor}/${file}.jpg`);
    expect(thumbKeyFor(key)).toBe(`evidence/${actor}/${file}.thumb.jpg`);
  });

  it('rechaza claves ajenas o mal formadas', () => {
    const own = buildObjectKey(actor, file, 'image/png');
    expect(() => assertOwnedObjectKey(own, actor)).not.toThrow();
    expect(() => assertOwnedObjectKey(own, '99999999-9999-4999-8999-999999999999')).toThrow(
      ValidationError,
    );
    expect(() => assertOwnedObjectKey('../etc/passwd', actor)).toThrow(ValidationError);
  });

  it('limita cantidad y tamaño', () => {
    expect(() => assertPhotoSize(0)).toThrow(ValidationError);
    expect(() => assertPhotoSize(MAX_PHOTO_BYTES + 1)).toThrow(ValidationError);
    const keys = Array.from({ length: 6 }, (_, i) =>
      buildObjectKey(actor, `22222222-2222-4222-8222-${String(i).padStart(12, '0')}`, 'image/jpeg'),
    );
    expect(() => assertPhotoKeys(keys, actor)).toThrow(ValidationError);
  });
});
