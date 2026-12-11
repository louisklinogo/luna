CREATE TYPE "public"."availability_block_kind" AS ENUM('unavailable', 'fitting_window', 'travel', 'production_focus');--> statement-breakpoint
CREATE TYPE "public"."expense_kind" AS ENUM('business_expense', 'owner_withdrawal');--> statement-breakpoint
CREATE TYPE "public"."garment_production_stage" AS ENUM('cutting', 'sewing', 'fitting', 'finishing', 'ready', 'delivered');--> statement-breakpoint
CREATE TYPE "public"."measurement_capture_mode" AS ENUM('in_person', 'virtual', 'notion_import');--> statement-breakpoint
CREATE TYPE "public"."order_kind" AS ENUM('individual', 'group');--> statement-breakpoint
CREATE TYPE "public"."order_status" AS ENUM('draft', 'confirmed', 'in_production', 'ready', 'delivered', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."payment_method" AS ENUM('momo', 'bank_transfer', 'cash', 'card');--> statement-breakpoint
CREATE TYPE "public"."pending_action_status" AS ENUM('pending', 'confirmed', 'rejected', 'expired');--> statement-breakpoint
CREATE TYPE "public"."staff_channel_provider" AS ENUM('telegram');--> statement-breakpoint
CREATE TYPE "public"."task_priority" AS ENUM('low', 'normal', 'high', 'urgent');--> statement-breakpoint
CREATE TYPE "public"."task_status" AS ENUM('open', 'in_progress', 'done', 'cancelled');--> statement-breakpoint
CREATE TABLE "availability_block" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"user_id" text,
	"kind" "availability_block_kind" DEFAULT 'unavailable' NOT NULL,
	"title" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "client_measurement" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"contact_id" uuid NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"date_taken" timestamp with time zone DEFAULT now() NOT NULL,
	"capture_mode" "measurement_capture_mode" DEFAULT 'in_person' NOT NULL,
	"neck" text,
	"shoulder" text,
	"chest" text,
	"bicep_round" text,
	"sleeve_length" text,
	"stomach" text,
	"top_length" text,
	"cuff" text,
	"waist" text,
	"hip" text,
	"lap" text,
	"calf" text,
	"trouser_length" text,
	"ankle_round" text,
	"notes" text,
	"measurement_file_key" text,
	"notion_page_id" text,
	"measured_by" text,
	"verified_by" text,
	"verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "client_measurement_workspace_id_unique" UNIQUE("workspace_id","id"),
	CONSTRAINT "client_measurement_workspace_contact_version_unique" UNIQUE("workspace_id","contact_id","version")
);
--> statement-breakpoint
CREATE TABLE "expense_entry" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"order_id" uuid,
	"kind" "expense_kind" DEFAULT 'business_expense' NOT NULL,
	"category" text NOT NULL,
	"description" text NOT NULL,
	"recipient_name" text,
	"amount_minor" integer NOT NULL,
	"currency" text DEFAULT 'GHS' NOT NULL,
	"method" "payment_method" DEFAULT 'momo' NOT NULL,
	"reference" text,
	"receipt_file_key" text,
	"incurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"recorded_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_garment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"order_id" uuid NOT NULL,
	"recipient_contact_id" uuid,
	"recipient_label" text,
	"measurement_id" uuid,
	"catalog_item_id" uuid,
	"garment_type" text NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"fabric_notes" text,
	"assigned_tailor" text,
	"unit_price_minor" integer DEFAULT 0 NOT NULL,
	"unit_cost_minor" integer DEFAULT 0 NOT NULL,
	"production_stage" "garment_production_stage" DEFAULT 'cutting' NOT NULL,
	"target_date" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"order_number" text NOT NULL,
	"order_kind" "order_kind" DEFAULT 'individual' NOT NULL,
	"group_title" text,
	"contact_id" uuid NOT NULL,
	"conversation_id" uuid,
	"event_date" timestamp with time zone,
	"status" "order_status" DEFAULT 'confirmed' NOT NULL,
	"total_minor" integer DEFAULT 0 NOT NULL,
	"currency" text DEFAULT 'GHS' NOT NULL,
	"notes" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "order_workspace_id_unique" UNIQUE("workspace_id","id"),
	CONSTRAINT "order_workspace_number_unique" UNIQUE("workspace_id","order_number")
);
--> statement-breakpoint
CREATE TABLE "payment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"order_id" uuid NOT NULL,
	"contact_id" uuid,
	"amount_minor" integer NOT NULL,
	"currency" text DEFAULT 'GHS' NOT NULL,
	"method" "payment_method" DEFAULT 'momo' NOT NULL,
	"reference" text,
	"receipt_file_key" text,
	"notes" text,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"recorded_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pending_action" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"proposed_by_user_id" text NOT NULL,
	"channel" text DEFAULT 'pwa' NOT NULL,
	"action_kind" text NOT NULL,
	"summary" text NOT NULL,
	"payload" jsonb NOT NULL,
	"status" "pending_action_status" DEFAULT 'pending' NOT NULL,
	"resolved_by_user_id" text,
	"resolved_at" timestamp with time zone,
	"result_ref" text,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "staff_channel_link" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"provider" "staff_channel_provider" DEFAULT 'telegram' NOT NULL,
	"external_chat_id" text NOT NULL,
	"external_username" text,
	"pairing_code" text,
	"pairing_expires_at" timestamp with time zone,
	"verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "task" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"contact_id" uuid,
	"conversation_id" uuid,
	"order_id" uuid,
	"assigned_to" text,
	"title" text NOT NULL,
	"description" text,
	"status" "task_status" DEFAULT 'open' NOT NULL,
	"priority" "task_priority" DEFAULT 'normal' NOT NULL,
	"due_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "appointment" ADD COLUMN "notes" text;--> statement-breakpoint
ALTER TABLE "appointment" ADD COLUMN "party_size" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "catalog_item" ADD COLUMN "garment_category" text;--> statement-breakpoint
ALTER TABLE "catalog_item" ADD COLUMN "fabric_notes" text;--> statement-breakpoint
ALTER TABLE "catalog_item" ADD COLUMN "media_keys" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "catalog_item" ADD COLUMN "client_consent_approved" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "contact" ADD COLUMN "full_name" text;--> statement-breakpoint
ALTER TABLE "contact" ADD COLUMN "email" text;--> statement-breakpoint
ALTER TABLE "contact" ADD COLUMN "notes" text;--> statement-breakpoint
ALTER TABLE "contact" ADD COLUMN "outreach_consent" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "contact" ADD COLUMN "last_outreach_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "availability_block" ADD CONSTRAINT "availability_block_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "availability_block" ADD CONSTRAINT "availability_block_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "client_measurement" ADD CONSTRAINT "client_measurement_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "client_measurement" ADD CONSTRAINT "client_measurement_workspace_contact_fk" FOREIGN KEY ("workspace_id","contact_id") REFERENCES "public"."contact"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expense_entry" ADD CONSTRAINT "expense_entry_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expense_entry" ADD CONSTRAINT "expense_entry_order_id_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."order"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_garment" ADD CONSTRAINT "order_garment_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_garment" ADD CONSTRAINT "order_garment_recipient_contact_id_contact_id_fk" FOREIGN KEY ("recipient_contact_id") REFERENCES "public"."contact"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_garment" ADD CONSTRAINT "order_garment_measurement_id_client_measurement_id_fk" FOREIGN KEY ("measurement_id") REFERENCES "public"."client_measurement"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_garment" ADD CONSTRAINT "order_garment_catalog_item_id_catalog_item_id_fk" FOREIGN KEY ("catalog_item_id") REFERENCES "public"."catalog_item"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_garment" ADD CONSTRAINT "order_garment_workspace_order_fk" FOREIGN KEY ("workspace_id","order_id") REFERENCES "public"."order"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order" ADD CONSTRAINT "order_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order" ADD CONSTRAINT "order_conversation_id_conversation_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversation"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order" ADD CONSTRAINT "order_workspace_contact_fk" FOREIGN KEY ("workspace_id","contact_id") REFERENCES "public"."contact"("workspace_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment" ADD CONSTRAINT "payment_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment" ADD CONSTRAINT "payment_contact_id_contact_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contact"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment" ADD CONSTRAINT "payment_workspace_order_fk" FOREIGN KEY ("workspace_id","order_id") REFERENCES "public"."order"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pending_action" ADD CONSTRAINT "pending_action_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pending_action" ADD CONSTRAINT "pending_action_proposed_by_user_id_user_id_fk" FOREIGN KEY ("proposed_by_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_channel_link" ADD CONSTRAINT "staff_channel_link_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_channel_link" ADD CONSTRAINT "staff_channel_link_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task" ADD CONSTRAINT "task_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task" ADD CONSTRAINT "task_contact_id_contact_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contact"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task" ADD CONSTRAINT "task_conversation_id_conversation_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversation"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task" ADD CONSTRAINT "task_order_id_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."order"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task" ADD CONSTRAINT "task_assigned_to_user_id_fk" FOREIGN KEY ("assigned_to") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "availability_block_workspace_start_index" ON "availability_block" USING btree ("workspace_id","starts_at");--> statement-breakpoint
CREATE INDEX "client_measurement_workspace_contact_index" ON "client_measurement" USING btree ("workspace_id","contact_id");--> statement-breakpoint
CREATE INDEX "expense_entry_workspace_incurred_index" ON "expense_entry" USING btree ("workspace_id","incurred_at");--> statement-breakpoint
CREATE INDEX "expense_entry_workspace_kind_index" ON "expense_entry" USING btree ("workspace_id","kind");--> statement-breakpoint
CREATE INDEX "order_garment_workspace_order_index" ON "order_garment" USING btree ("workspace_id","order_id");--> statement-breakpoint
CREATE INDEX "order_garment_workspace_stage_index" ON "order_garment" USING btree ("workspace_id","production_stage");--> statement-breakpoint
CREATE INDEX "order_workspace_status_index" ON "order" USING btree ("workspace_id","status");--> statement-breakpoint
CREATE INDEX "order_workspace_contact_index" ON "order" USING btree ("workspace_id","contact_id");--> statement-breakpoint
CREATE INDEX "payment_workspace_order_index" ON "payment" USING btree ("workspace_id","order_id");--> statement-breakpoint
CREATE INDEX "payment_workspace_received_index" ON "payment" USING btree ("workspace_id","received_at");--> statement-breakpoint
CREATE INDEX "pending_action_workspace_status_index" ON "pending_action" USING btree ("workspace_id","status");--> statement-breakpoint
CREATE INDEX "pending_action_user_status_index" ON "pending_action" USING btree ("proposed_by_user_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "staff_channel_link_provider_chat_unique" ON "staff_channel_link" USING btree ("provider","external_chat_id");--> statement-breakpoint
CREATE UNIQUE INDEX "staff_channel_link_workspace_user_provider_unique" ON "staff_channel_link" USING btree ("workspace_id","user_id","provider");--> statement-breakpoint
CREATE INDEX "task_workspace_status_index" ON "task" USING btree ("workspace_id","status");--> statement-breakpoint
CREATE INDEX "task_workspace_due_index" ON "task" USING btree ("workspace_id","due_at");