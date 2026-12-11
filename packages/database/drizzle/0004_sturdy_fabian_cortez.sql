CREATE TYPE "public"."catalog_availability" AS ENUM('in_stock', 'low_stock', 'out_of_stock', 'made_to_order');--> statement-breakpoint
CREATE TYPE "public"."catalog_item_kind" AS ENUM('product', 'service');--> statement-breakpoint
CREATE TYPE "public"."catalog_item_status" AS ENUM('active', 'hidden', 'archived');--> statement-breakpoint
ALTER TABLE "product" RENAME TO "catalog_item";--> statement-breakpoint
ALTER TABLE "catalog_item" RENAME CONSTRAINT "product_workspace_id_workspace_id_fk" TO "catalog_item_workspace_id_workspace_id_fk";--> statement-breakpoint
ALTER TABLE "catalog_item" ADD COLUMN "kind" "catalog_item_kind" DEFAULT 'product' NOT NULL;--> statement-breakpoint
ALTER TABLE "catalog_item" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "catalog_item" ADD COLUMN "availability" "catalog_availability";--> statement-breakpoint
ALTER TABLE "catalog_item" ADD COLUMN "status" "catalog_item_status" DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "catalog_item" ADD COLUMN "duration_minutes" integer;--> statement-breakpoint
ALTER TABLE "catalog_item" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
DROP INDEX "product_workspace_available_index";--> statement-breakpoint
UPDATE "catalog_item" SET "availability" = (CASE WHEN "available" THEN 'in_stock' ELSE 'out_of_stock' END)::"catalog_availability";--> statement-breakpoint
ALTER TABLE "catalog_item" DROP COLUMN "variants";--> statement-breakpoint
ALTER TABLE "catalog_item" DROP COLUMN "available";--> statement-breakpoint
CREATE TABLE "catalog_enquiry" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"variant_id" uuid,
	"contact_id" uuid,
	"conversation_id" uuid,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "catalog_variant" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"name" text NOT NULL,
	"price_minor" integer,
	"availability" "catalog_availability",
	"position" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "appointment" ADD COLUMN "catalog_item_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "catalog_enquiry_workspace_conversation_item_unique" ON "catalog_enquiry" USING btree ("workspace_id","conversation_id","item_id");--> statement-breakpoint
CREATE INDEX "catalog_enquiry_workspace_item_index" ON "catalog_enquiry" USING btree ("workspace_id","item_id");--> statement-breakpoint
CREATE UNIQUE INDEX "catalog_item_workspace_id_unique" ON "catalog_item" USING btree ("workspace_id","id");--> statement-breakpoint
CREATE INDEX "catalog_item_workspace_status_index" ON "catalog_item" USING btree ("workspace_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "catalog_variant_workspace_id_unique" ON "catalog_variant" USING btree ("workspace_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "catalog_variant_workspace_item_name_unique" ON "catalog_variant" USING btree ("workspace_id","item_id","name");--> statement-breakpoint
ALTER TABLE "catalog_enquiry" ADD CONSTRAINT "catalog_enquiry_workspace_item_fk" FOREIGN KEY ("workspace_id","item_id") REFERENCES "public"."catalog_item"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_enquiry" ADD CONSTRAINT "catalog_enquiry_workspace_variant_fk" FOREIGN KEY ("workspace_id","variant_id") REFERENCES "public"."catalog_variant"("workspace_id","id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_enquiry" ADD CONSTRAINT "catalog_enquiry_workspace_contact_fk" FOREIGN KEY ("workspace_id","contact_id") REFERENCES "public"."contact"("workspace_id","id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_enquiry" ADD CONSTRAINT "catalog_enquiry_workspace_conversation_fk" FOREIGN KEY ("workspace_id","conversation_id") REFERENCES "public"."conversation"("workspace_id","id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_variant" ADD CONSTRAINT "catalog_variant_workspace_item_fk" FOREIGN KEY ("workspace_id","item_id") REFERENCES "public"."catalog_item"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_workspace_catalog_item_fk" FOREIGN KEY ("workspace_id","catalog_item_id") REFERENCES "public"."catalog_item"("workspace_id","id") ON DELETE set null ON UPDATE no action;
