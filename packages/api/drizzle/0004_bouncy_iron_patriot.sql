CREATE TABLE "daily_scores" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"date" date NOT NULL,
	"index" integer NOT NULL,
	"calorie_component" numeric NOT NULL,
	"quality_component" numeric NOT NULL,
	"nova_subscore" numeric NOT NULL,
	"variety_subscore" numeric,
	"variety_distinct_foods" integer,
	"variety_distinct_groups" integer,
	"total_kcal" numeric NOT NULL,
	"maintenance_kcal_at_time" numeric NOT NULL,
	"nova_confidence" numeric NOT NULL,
	"upf_share" numeric NOT NULL,
	"complete" boolean NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "daily_scores" ADD CONSTRAINT "daily_scores_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "daily_scores_user_id_date_key" ON "daily_scores" USING btree ("user_id","date");