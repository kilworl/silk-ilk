import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3333),
  HOST: z.string().default('0.0.0.0'),
  PUBLIC_URL: z.string().url().default('http://127.0.0.1:3333'),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET debe tener al menos 32 caracteres'),
  JWT_EXPIRES_IN: z.string().default('12h'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  ALERT_PROLONGED_USE_DAYS: z.coerce.number().int().positive().default(30),
  ALERT_MAINTENANCE_DAYS: z.coerce.number().int().positive().default(7),
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  STORAGE_LOCAL_DIR: z.string().default('./storage'),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_FORCE_PATH_STYLE: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  S3_PREFIX: z.string().optional(),
});

export type Env = z.infer<typeof EnvSchema>;

export const loadEnv = (source: NodeJS.ProcessEnv = process.env): Env => {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Configuración inválida:\n${issues}`);
  }
  const env = parsed.data;
  if (env.STORAGE_DRIVER === 's3') {
    const missing = [
      !env.S3_BUCKET && 'S3_BUCKET',
      !env.S3_ACCESS_KEY_ID && 'S3_ACCESS_KEY_ID',
      !env.S3_SECRET_ACCESS_KEY && 'S3_SECRET_ACCESS_KEY',
    ].filter(Boolean);
    if (missing.length) {
      throw new Error(`STORAGE_DRIVER=s3 requiere: ${missing.join(', ')}`);
    }
  }
  return env;
};
