CREATE TABLE "subscription_payments" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"account_role" varchar(20) NOT NULL,
	"plan" varchar(30) NOT NULL,
	"amount" integer NOT NULL,
	"provider" varchar(20) NOT NULL,
	"sender_phone" varchar(40) NOT NULL,
	"transaction_reference" varchar(100) NOT NULL,
	"status" varchar(20) DEFAULT 'en attente' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"reviewed_at" timestamp,
	"reviewed_by" integer,
	"valid_until" timestamp,
	CONSTRAINT "subscription_payments_transaction_reference_unique" UNIQUE("transaction_reference"),
	CONSTRAINT "subscription_payment_role_check" CHECK ("subscription_payments"."account_role" in ('doctor', 'hospital')),
	CONSTRAINT "subscription_payment_plan_check" CHECK ("subscription_payments"."plan" in ('essentiel', 'professionnel')),
	CONSTRAINT "subscription_payment_amount_check" CHECK ("subscription_payments"."amount" in (15000, 30000)),
	CONSTRAINT "subscription_payment_provider_check" CHECK ("subscription_payments"."provider" in ('celtiis', 'mtn', 'moov')),
	CONSTRAINT "subscription_payment_status_check" CHECK ("subscription_payments"."status" in ('en attente', 'validé', 'refusé'))
);
--> statement-breakpoint
ALTER TABLE "subscription_payments" ADD CONSTRAINT "subscription_payments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_payments" ADD CONSTRAINT "subscription_payments_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "subscription_payment_user_idx" ON "subscription_payments" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "subscription_payment_status_idx" ON "subscription_payments" USING btree ("status","created_at");