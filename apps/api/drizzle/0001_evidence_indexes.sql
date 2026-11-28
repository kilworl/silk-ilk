CREATE TABLE "movement_photos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"movement_id" uuid NOT NULL,
	"object_key" varchar(240) NOT NULL,
	"thumb_key" varchar(240) NOT NULL,
	"content_type" varchar(40) NOT NULL,
	"byte_size" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "movement_photos" ADD CONSTRAINT "movement_photos_movement_id_movements_id_fk" FOREIGN KEY ("movement_id") REFERENCES "public"."movements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "movement_photos_movement_idx" ON "movement_photos" USING btree ("movement_id");--> statement-breakpoint
CREATE INDEX "assets_type_status_idx" ON "assets" USING btree ("type","status");--> statement-breakpoint
CREATE INDEX "assets_updated_at_idx" ON "assets" USING btree ("updated_at");--> statement-breakpoint
CREATE INDEX "movements_occurred_at_idx" ON "movements" USING btree ("occurred_at");--> statement-breakpoint
CREATE INDEX "movements_type_idx" ON "movements" USING btree ("type");--> statement-breakpoint
CREATE INDEX "movements_performed_by_idx" ON "movements" USING btree ("performed_by_id");--> statement-breakpoint
CREATE INDEX "projects_active_idx" ON "projects" USING btree ("active");--> statement-breakpoint
CREATE INDEX "users_role_active_idx" ON "users" USING btree ("role","active");