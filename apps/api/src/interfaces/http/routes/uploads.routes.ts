import type { FastifyInstance } from 'fastify';
import { UnauthorizedError, ValidationError } from '../../../domain/shared/errors.js';
import { MAX_PHOTO_BYTES } from '../../../domain/movement/photo.js';
import type { ObjectStorage } from '../../../application/ports/services.js';
import type { UseCases } from '../../../container.js';
import { authenticate } from '../plugins/auth.js';
import { PresignBody, SignedObjectQuery } from '../schemas.js';
import {
  buildSignaturePayload,
  isValidSignature,
} from '../../../infrastructure/storage/signed-url.js';
import { contentTypeOf } from '../../../infrastructure/storage/local-disk-storage.js';

export const presignRoutes = (useCases: UseCases) => async (app: FastifyInstance) => {
  app.addHook('preHandler', authenticate);
  app.post('/uploads/presign', async (request) =>
    useCases.presignUpload.execute(request.actor, PresignBody.parse(request.body)),
  );
};

/**
 * PUT/GET del adaptador local. La firma HMAC en la query sustituye al JWT
 * para que el navegador y el celular suban el archivo directo, sin cookie.
 */
export const localObjectRoutes =
  (opts: { storage: ObjectStorage; signingSecret: string }) => async (app: FastifyInstance) => {
    app.addContentTypeParser(
      ['image/jpeg', 'image/png', 'image/webp', 'application/octet-stream'],
      { parseAs: 'buffer', bodyLimit: MAX_PHOTO_BYTES },
      (_req, body, done) => done(null, body),
    );

    const verify = (method: 'PUT' | 'GET', query: unknown) => {
      const parsed = SignedObjectQuery.parse(query);
      if (parsed.expires * 1000 < Date.now())
        throw new UnauthorizedError('El enlace de carga expiró.');
      const payload = buildSignaturePayload(
        method,
        parsed.key,
        parsed.expires,
        method === 'PUT' ? (parsed.contentType ?? '') : '',
      );
      if (!isValidSignature(opts.signingSecret, payload, parsed.sig)) {
        throw new UnauthorizedError('Firma de carga inválida.');
      }
      return parsed;
    };

    app.put('/uploads/object', { bodyLimit: MAX_PHOTO_BYTES }, async (request, reply) => {
      const { key, contentType } = verify('PUT', request.query);
      const body = request.body;
      if (!Buffer.isBuffer(body) || body.length === 0) {
        throw new ValidationError('El archivo está vacío.');
      }
      if (body.length > MAX_PHOTO_BYTES)
        throw new ValidationError('La evidencia no puede superar los 8 MB.');
      await opts.storage.putObject(key, body, contentType ?? contentTypeOf(key));
      return reply.status(201).send({ key });
    });

    app.get('/uploads/object', async (request, reply) => {
      const { key } = verify('GET', request.query);
      const object = await opts.storage.getObject(key);
      if (!object)
        return reply
          .status(404)
          .send({ error: { code: 'NOT_FOUND', message: 'Archivo no encontrado.' } });
      return reply
        .header('content-type', object.contentType)
        .header('cache-control', 'private, max-age=300')
        .send(object.body);
    });
  };
