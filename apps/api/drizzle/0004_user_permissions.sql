-- Permisos personalizados por usuario (NULL = los de su rol).
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "permissions" text[];
--> statement-breakpoint
ALTER TYPE "public"."audit_action" ADD VALUE IF NOT EXISTS 'user.permissions';
