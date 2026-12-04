ALTER TYPE "public"."asset_status" ADD VALUE 'prestado' BEFORE 'mantenimiento';--> statement-breakpoint
ALTER TYPE "public"."asset_status" ADD VALUE 'danado' BEFORE 'baja';--> statement-breakpoint
ALTER TYPE "public"."asset_status" ADD VALUE 'perdido' BEFORE 'baja';--> statement-breakpoint
ALTER TYPE "public"."audit_action" ADD VALUE 'movement_type.create' BEFORE 'project.create';--> statement-breakpoint
ALTER TYPE "public"."audit_action" ADD VALUE 'movement_type.update' BEFORE 'project.create';--> statement-breakpoint
ALTER TYPE "public"."audit_entity" ADD VALUE 'movement_type' BEFORE 'project';--> statement-breakpoint
CREATE TABLE "movement_types" (
	"id" uuid PRIMARY KEY NOT NULL,
	"code" varchar(40) NOT NULL,
	"name" varchar(60) NOT NULL,
	"description" varchar(300),
	"from_statuses" varchar(20)[] NOT NULL,
	"to_status" varchar(20),
	"requires_project" boolean DEFAULT false NOT NULL,
	"requires_responsible" boolean DEFAULT false NOT NULL,
	"requires_photos" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "movement_types_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "movements" ALTER COLUMN "type" SET DATA TYPE varchar(40);--> statement-breakpoint
CREATE INDEX "movement_types_active_idx" ON "movement_types" USING btree ("active");--> statement-breakpoint
DROP TYPE "public"."movement_type";