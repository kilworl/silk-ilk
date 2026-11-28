import { createHmac, timingSafeEqual } from 'node:crypto';

export const signPayload = (secret: string, payload: string): string =>
  createHmac('sha256', secret).update(payload).digest('base64url');

export const buildSignaturePayload = (
  method: 'PUT' | 'GET',
  key: string,
  expires: number,
  contentType = '',
): string => `${method}\n${key}\n${expires}\n${contentType}`;

export const isValidSignature = (secret: string, payload: string, signature: string): boolean => {
  const expected = Buffer.from(signPayload(secret, payload));
  const actual = Buffer.from(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
};
