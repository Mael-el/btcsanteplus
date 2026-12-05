CREATE TABLE "directory_professionals" (
	"id" serial PRIMARY KEY NOT NULL,
	"source_id" varchar(120) NOT NULL,
	"facility_id" integer NOT NULL,
	"full_name" varchar(180) NOT NULL,
	"profession" varchar(30) NOT NULL,
	"specialty" varchar(120),
	"public_phone" varchar(40),
	"source_name" varchar(100) NOT NULL,
	"source_url" text NOT NULL,
	"confirmed_on" date NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "directory_professionals_source_id_unique" UNIQUE("source_id"),
	CONSTRAINT "directory_profession_check" CHECK ("directory_professionals"."profession" in ('doctor', 'nurse', 'pharmacist', 'midwife', 'laboratory'))
);
--> statement-breakpoint
ALTER TABLE "health_facility_listings" ALTER COLUMN "latitude" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "health_facility_listings" ALTER COLUMN "longitude" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "directory_professionals" ADD CONSTRAINT "directory_professionals_facility_id_health_facility_listings_id_fk" FOREIGN KEY ("facility_id") REFERENCES "public"."health_facility_listings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "directory_professional_facility_idx" ON "directory_professionals" USING btree ("facility_id");--> statement-breakpoint
ALTER TABLE "directory_professionals" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "directory_professionals" FROM PUBLIC;
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON TABLE public.directory_professionals FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON TABLE public.directory_professionals FROM authenticated; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sante_app') THEN
    REVOKE INSERT, UPDATE, DELETE ON TABLE public.directory_professionals FROM sante_app;
    GRANT SELECT ON TABLE public.directory_professionals TO sante_app;
    CREATE POLICY directory_server_read ON public.directory_professionals FOR SELECT TO sante_app USING (true);
  END IF;
END $$;
