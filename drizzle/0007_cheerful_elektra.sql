CREATE TABLE "professional_trials" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"started_at" timestamp DEFAULT now() NOT NULL,
	"valid_until" timestamp NOT NULL,
	CONSTRAINT "professional_trials_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
ALTER TABLE "professional_trials" ADD CONSTRAINT "professional_trials_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "professional_trial_expiry_idx" ON "professional_trials" USING btree ("valid_until");--> statement-breakpoint
INSERT INTO "professional_trials" ("user_id", "started_at", "valid_until")
SELECT "id", now(), now() + interval '30 days'
FROM "users"
WHERE "role" IN ('doctor', 'hospital')
ON CONFLICT ("user_id") DO NOTHING;