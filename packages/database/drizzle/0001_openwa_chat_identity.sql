ALTER TABLE "contact" ALTER COLUMN "phone" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "contact" ADD COLUMN "whatsapp_chat_id" text;--> statement-breakpoint
UPDATE "contact" SET "whatsapp_chat_id" = "phone", "phone" = NULL WHERE "phone" LIKE '%@%';--> statement-breakpoint
CREATE UNIQUE INDEX "contact_workspace_whatsapp_chat_id_unique" ON "contact" USING btree ("workspace_id","whatsapp_chat_id");
