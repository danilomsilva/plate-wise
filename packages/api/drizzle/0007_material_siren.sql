ALTER TABLE "entry_items" ADD COLUMN "position" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "entries" DROP COLUMN "raw_llm_response";