CREATE TABLE "foods" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"normalised_name" text NOT NULL,
	"source" text NOT NULL,
	"external_id" text,
	"kcal_per_100g" numeric NOT NULL,
	"protein_per_100g" numeric NOT NULL,
	"carbs_per_100g" numeric NOT NULL,
	"fat_per_100g" numeric NOT NULL,
	"nova_group" integer,
	"food_group" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "foods_normalised_name_key" ON "foods" USING btree ("normalised_name");