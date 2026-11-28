import path from 'node:path';
import { S3Client } from '@aws-sdk/client-s3';
import type { ObjectStorage } from '../../application/ports/services.js';
import type { Env } from '../config/env.js';
import { LocalDiskStorage } from './local-disk-storage.js';
import { S3ObjectStorage } from './s3-storage.js';

export const createObjectStorage = (env: Env): ObjectStorage => {
  if (env.STORAGE_DRIVER === 's3') {
    return new S3ObjectStorage({
      client: new S3Client({
        region: env.S3_REGION,
        endpoint: env.S3_ENDPOINT || undefined,
        forcePathStyle: env.S3_FORCE_PATH_STYLE ?? Boolean(env.S3_ENDPOINT),
        credentials: {
          accessKeyId: env.S3_ACCESS_KEY_ID!,
          secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
        },
      }),
      bucket: env.S3_BUCKET!,
      prefix: env.S3_PREFIX,
    });
  }
  return new LocalDiskStorage({
    rootDir: path.resolve(env.STORAGE_LOCAL_DIR),
    publicBaseUrl: env.PUBLIC_URL.replace(/\/$/, ''),
    signingSecret: env.JWT_SECRET,
  });
};
