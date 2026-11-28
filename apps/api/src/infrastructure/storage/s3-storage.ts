import type { S3Client } from '@aws-sdk/client-s3';
import { GetObjectCommand, HeadObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { ObjectStorage, PresignedUpload } from '../../application/ports/services.js';
import type { PhotoContentType } from '../../domain/movement/photo.js';

export interface S3StorageOptions {
  client: S3Client;
  bucket: string;
  prefix?: string;
}

/** Adaptador S3 compatible (AWS, Cloudflare R2, MinIO, etc.). */
export class S3ObjectStorage implements ObjectStorage {
  constructor(private readonly options: S3StorageOptions) {}

  private key(key: string): string {
    const prefix = this.options.prefix?.replace(/\/$/, '');
    return prefix ? `${prefix}/${key}` : key;
  }

  async presignUpload(input: {
    key: string;
    contentType: PhotoContentType;
    byteSize: number;
  }): Promise<PresignedUpload> {
    const command = new PutObjectCommand({
      Bucket: this.options.bucket,
      Key: this.key(input.key),
      ContentType: input.contentType,
      ContentLength: input.byteSize,
    });
    const uploadUrl = await getSignedUrl(this.options.client, command, { expiresIn: 15 * 60 });
    return {
      key: input.key,
      uploadUrl,
      method: 'PUT',
      headers: { 'content-type': input.contentType },
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    };
  }

  async exists(key: string): Promise<boolean> {
    try {
      await this.options.client.send(
        new HeadObjectCommand({ Bucket: this.options.bucket, Key: this.key(key) }),
      );
      return true;
    } catch {
      return false;
    }
  }

  async getObject(key: string): Promise<{ body: Buffer; contentType: string } | null> {
    try {
      const res = await this.options.client.send(
        new GetObjectCommand({ Bucket: this.options.bucket, Key: this.key(key) }),
      );
      const bytes = await res.Body?.transformToByteArray();
      if (!bytes) return null;
      return {
        body: Buffer.from(bytes),
        contentType: res.ContentType ?? 'application/octet-stream',
      };
    } catch {
      return null;
    }
  }

  async putObject(key: string, body: Buffer, contentType: string): Promise<void> {
    await this.options.client.send(
      new PutObjectCommand({
        Bucket: this.options.bucket,
        Key: this.key(key),
        Body: body,
        ContentType: contentType,
      }),
    );
  }

  signDownload(key: string, expiresInSeconds = 3600): Promise<string> {
    return getSignedUrl(
      this.options.client,
      new GetObjectCommand({ Bucket: this.options.bucket, Key: this.key(key) }),
      { expiresIn: expiresInSeconds },
    );
  }
}
