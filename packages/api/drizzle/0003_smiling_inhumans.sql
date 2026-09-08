CREATE TABLE "entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"date" date NOT NULL,
	"slot" text NOT NULL,
	"logged_at" timestamp with time zone NOT NULL,
	"raw_text" text,
	"raw_llm_response" jsonb,
	"prompt_version" text,
	"source" text NOT NULL,
	"copied_from_entry_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "entry_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entry_id" uuid NOT NULL,
	"food_id" uuid,
	"name" text NOT NULL,
	"quantity" numeric NOT NULL,
	"unit" text NOT NULL,
	"kcal" numeric NOT NULL,
	"protein_g" numeric NOT NULL,
	"carbs_g" numeric NOT NULL,
	"fat_g" numeric NOT NULL,
	"nova_group" integer NOT NULL,
	"nova_source" text NOT NULL,
	"food_group" text NOT NULL,
	"confidence" numeric NOT NULL,
	"assumed_quantity" boolean NOT NULL,
	"estimated" boolean NOT NULL
);
--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entry_items" ADD CONSTRAINT "entry_items_entry_id_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entry_items" ADD CONSTRAINT "entry_items_food_id_foods_id_fk" FOREIGN KEY ("food_id") REFERENCES "public"."foods"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "entries_user_id_date_idx" ON "entries" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX "entry_items_entry_id_idx" ON "entry_items" USING btree ("entry_id");--> statement-breakpoint
CREATE INDEX "entry_items_food_id_idx" ON "entry_items" USING btree ("food_id");