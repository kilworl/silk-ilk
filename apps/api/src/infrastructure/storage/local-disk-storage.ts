import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type {
  ObjectStorage,
  PresignedUpload,
  UploadContentType,
} from '../../application/ports/services.js';
import { buildSignaturePayload, signPayload } from './signed-url.js';

const DEFAULT_TTL = 15 * 60;

export interface LocalDiskOptions {
  rootDir: string;
  publicBaseUrl: string;
  signingSecret: string;
}

/**
 * Adaptador de desarrollo: archivos en disco y URLs prefirmadas que apuntan
 * a la propia API (`/api/v1/uploads/object`). En producción se usa el adaptador S3.
 */
export class LocalDiskStorage implements ObjectStorage {
  constructor(private readonly options: LocalDiskOptions) {}

  async presignUpload(input: {
    key: string;
    contentType: UploadContentType;
    byteSize: number;
  }): Promise<PresignedUpload> {
    const expiresAt = new Date(Date.now() + DEFAULT_TTL * 1000);
    const expires = Math.floor(expiresAt.getTime() / 1000);
    const sig = signPayload(
      this.options.signingSecret,
      buildSignaturePayload('PUT', input.key, expires, input.contentType),
    );
    const url = this.objectUrl({ key: input.key, expires, sig, contentType: input.contentType });
    return {
      key: input.key,
      uploadUrl: url,
      method: 'PUT',
      headers: { 'content-type': input.contentType },
      expiresAt,
    };
  }

  async exists(key: string): Promise<boolean> {
    try {
      await stat(this.abs(key));
      return true;
    } catch {
      return false;
    }
  }

  async getObject(key: string): Promise<{ body: Buffer; contentType: string } | null> {
    try {
      const body = await readFile(this.abs(key));
      return { body, contentType: contentTypeOf(key) };
    } catch {
      return null;
    }
  }

  async putObject(key: string, body: Buffer, _contentType: string): Promise<void> {
    const file = this.abs(key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, body);
  }

  async signDownload(key: string, expiresInSeconds = 3600): Promise<string> {
    const expires = Math.floor(Date.now() / 1000) + expiresInSeconds;
    const sig = signPayload(this.options.signingSecret, buildSignaturePayload('GET', key, expires));
    return this.objectUrl({ key, expires, sig });
  }

  private objectUrl(q: {
    key: string;
    expires: number;
    sig: string;
    contentType?: string;
  }): string {
    const params = new URLSearchParams({
      key: q.key,
      expires: String(q.expires),
      sig: q.sig,
    });
    if (q.contentType) params.set('contentType', q.contentType);
    return `${this.options.publicBaseUrl}/api/v1/uploads/object?${params.toString()}`;
  }

  private abs(key: string): string {
    const safe = path.normalize(key).replace(/^(\.\.(\/|\\|$))+/, '');
    return path.join(this.options.rootDir, safe);
  }
}

export const contentTypeOf = (key: string): string => {
  if (key.endsWith('.mp4')) return 'video/mp4';
  if (key.endsWith('.mov')) return 'video/quicktime';
  if (key.endsWith('.webm')) return 'video/webm';
  if (key.endsWith('.glb')) return 'model/gltf-binary';
  if (key.endsWith('.png')) return 'image/png';
  if (key.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
};
