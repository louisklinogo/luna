CREATE TYPE "public"."whatsapp_connection_status" AS ENUM('disconnected', 'connecting', 'pairing', 'connected', 'error');--> statement-breakpoint
CREATE TABLE "workspace_whatsapp_connection" (
	"workspace_id" uuid PRIMARY KEY NOT NULL,
	"status" "whatsapp_connection_status" DEFAULT 'disconnected' NOT NULL,
	"phone_number" text,
	"pairing_qr_code_data_url" text,
	"pairing_qr_expires_at" timestamp with time zone,
	"last_error" text,
	"connect_requested_at" timestamp with time zone,
	"worker_heartbeat_at" timestamp with time zone,
	"connected_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "workspace_whatsapp_connection" ADD CONSTRAINT "workspace_whatsapp_connection_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;