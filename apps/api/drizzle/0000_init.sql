CREATE TYPE "public"."asset_status" AS ENUM('disponible', 'en_uso', 'mantenimiento', 'baja');--> statement-breakpoint
CREATE TYPE "public"."asset_type" AS ENUM('herramienta', 'equipo', 'andamio', 'componente');--> statement-breakpoint
CREATE TYPE "public"."movement_type" AS ENUM('salida', 'traslado', 'devolucion', 'envio_mantenimiento', 'retorno_mantenimiento');--> statement-breakpoint
CREATE TYPE "public"."role" AS ENUM('admin', 'bodega', 'campo', 'cliente');--> statement-breakpoint
CREATE TABLE "asset_sequences" (
	"type" "asset_type" PRIMARY KEY NOT NULL,
	"value" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "assets" (
	"id" uuid PRIMARY KEY NOT NULL,
	"code" varchar(20) NOT NULL,
	"type" "asset_type" NOT NULL,
	"name" varchar(120) NOT NULL,
	"brand" varchar(80),
	"serial" varchar(80),
	"status" "asset_status" NOT NULL,
	"current_project_id" uuid,
	"current_responsible_id" uuid,
	"location" varchar(200),
	"expected_return_at" timestamp with time zone,
	"last_movement_at" timestamp with time zone,
	"version" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assets_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "movements" (
	"id" uuid PRIMARY KEY NOT NULL,
	"client_id" uuid NOT NULL,
	"asset_id" uuid NOT NULL,
	"type" "movement_type" NOT NULL,
	"from_status" "asset_status" NOT NULL,
	"to_status" "asset_status" NOT NULL,
	"from_project_id" uuid,
	"to_project_id" uuid,
	"responsible_id" uuid,
	"performed_by_id" uuid NOT NULL,
	"location" varchar(200),
	"latitude" double precision,
	"longitude" double precision,
	"notes" text,
	"expected_return_at" timestamp with time zone,
	"occurred_at" timestamp with time zone NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "movements_client_id_unique" UNIQUE("client_id")
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" uuid PRIMARY KEY NOT NULL,
	"code" varchar(20) NOT NULL,
	"name" varchar(160) NOT NULL,
	"client" varchar(160),
	"location" varchar(200),
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "projects_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" varchar(120) NOT NULL,
	"email" varchar(160) NOT NULL,
	"role" "role" NOT NULL,
	"password_hash" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "assets" ADD CONSTRAINT "assets_current_project_id_projects_id_fk" FOREIGN KEY ("current_project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assets" ADD CONSTRAINT "assets_current_responsible_id_users_id_fk" FOREIGN KEY ("current_responsible_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movements" ADD CONSTRAINT "movements_asset_id_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movements" ADD CONSTRAINT "movements_from_project_id_projects_id_fk" FOREIGN KEY ("from_project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movements" ADD CONSTRAINT "movements_to_project_id_projects_id_fk" FOREIGN KEY ("to_project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movements" ADD CONSTRAINT "movements_responsible_id_users_id_fk" FOREIGN KEY ("responsible_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movements" ADD CONSTRAINT "movements_performed_by_id_users_id_fk" FOREIGN KEY ("performed_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assets_status_idx" ON "assets" USING btree ("status");--> statement-breakpoint
CREATE INDEX "assets_project_idx" ON "assets" USING btree ("current_project_id");--> statement-breakpoint
CREATE INDEX "assets_responsible_idx" ON "assets" USING btree ("current_responsible_id");--> statement-breakpoint
CREATE INDEX "movements_asset_idx" ON "movements" USING btree ("asset_id","occurred_at");