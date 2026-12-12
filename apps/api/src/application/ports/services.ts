import type { SheetRow } from '../../domain/asset/inventory-import.js';
import type { VideoContentType } from '../../domain/asset/media.js';
import type { Model3dContentType } from '../../domain/asset/model-3d.js';
import type { PhotoContentType } from '../../domain/movement/photo.js';
export type { PhotoContentType } from '../../domain/movement/photo.js';
export type UploadContentType = PhotoContentType | VideoContentType | Model3dContentType;
import type { Permission } from '../../domain/user/permissions.js';
import type { Role } from '../../domain/user/user.js';

export interface Clock {
  now(): Date;
}

export interface IdGenerator {
  next(): string;
}

export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  verify(plain: string, hash: string): Promise<boolean>;
}

export interface AuthTokenPayload {
  sub: string;
  role: Role;
  name: string;
}

export interface TokenIssuer {
  issue(payload: AuthTokenPayload): Promise<string>;
}

/** Usuario autenticado que ejecuta un caso de uso. */
export interface Actor {
  id: string;
  role: Role;
  /** Permisos efectivos; si faltan se usan los de su rol. */
  permissions?: readonly Permission[];
}

export interface PresignedUpload {
  key: string;
  uploadUrl: string;
  method: 'PUT';
  headers: Record<string, string>;
  expiresAt: Date;
}

/** Almacenamiento de objetos (disco local o S3 compatible). El dominio no lo conoce. */
export interface ObjectStorage {
  presignUpload(input: {
    key: string;
    contentType: UploadContentType;
    byteSize: number;
  }): Promise<PresignedUpload>;
  exists(key: string): Promise<boolean>;
  getObject(key: string): Promise<{ body: Buffer; contentType: string } | null>;
  putObject(key: string, body: Buffer, contentType: string): Promise<void>;
  signDownload(key: string, expiresInSeconds?: number): Promise<string>;
}

export interface ImageProcessor {
  thumbnail(input: Buffer): Promise<{ body: Buffer; contentType: 'image/jpeg' }>;
}

export interface PhotoView {
  id: string;
  url: string;
  thumbUrl: string;
  contentType: string;
  byteSize: number;
}

export type ExportFormat = 'xlsx' | 'pdf';

export interface ExportColumn {
  header: string;
  key: string;
  width?: number;
}

export interface ExportDocument {
  title: string;
  subtitle?: string;
  generatedAt: Date;
  columns: ExportColumn[];
  rows: Record<string, string | number>[];
}

export interface ReportRenderer {
  excel(doc: ExportDocument): Promise<Buffer>;
  pdf(doc: ExportDocument): Promise<Buffer>;
}

export interface SpreadsheetTemplate {
  sheetName: string;
  columns: { key: string; header: string; width?: number; note?: string; options?: string[] }[];
  examples: Record<string, string>[];
  instructions: string[];
}

/** Lectura y generación de hojas de cálculo (.xlsx). El caso de uso no conoce ExcelJS. */
export interface SpreadsheetGateway {
  /** Lee la primera hoja: encabezados en la fila 1, datos desde la fila 2. */
  read(file: Buffer): Promise<{ headers: string[]; rows: SheetRow[] }>;
  buildTemplate(template: SpreadsheetTemplate): Promise<Buffer>;
}
