CREATE TABLE "hospital_admissions" (
	"id" serial PRIMARY KEY NOT NULL,
	"patient_id" integer NOT NULL,
	"hospital_id" integer NOT NULL,
	"consent_id" integer NOT NULL,
	"registered_by" integer NOT NULL,
	"admitted_at" timestamp DEFAULT now() NOT NULL,
	"ended_at" timestamp,
	CONSTRAINT "hospital_admissions_consent_id_unique" UNIQUE("consent_id")
);
--> statement-breakpoint
ALTER TABLE "hospital_admissions" ADD CONSTRAINT "hospital_admissions_patient_id_users_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hospital_admissions" ADD CONSTRAINT "hospital_admissions_hospital_id_hospitals_id_fk" FOREIGN KEY ("hospital_id") REFERENCES "public"."hospitals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hospital_admissions" ADD CONSTRAINT "hospital_admissions_consent_id_care_consents_id_fk" FOREIGN KEY ("consent_id") REFERENCES "public"."care_consents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hospital_admissions" ADD CONSTRAINT "hospital_admissions_registered_by_users_id_fk" FOREIGN KEY ("registered_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "hospital_admissions_open_idx" ON "hospital_admissions" USING btree ("hospital_id","patient_id") WHERE "hospital_admissions"."ended_at" is null;--> statement-breakpoint
CREATE INDEX "hospital_admissions_patient_idx" ON "hospital_admissions" USING btree ("patient_id");