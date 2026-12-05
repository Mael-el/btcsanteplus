ALTER TABLE "access_requests" DROP CONSTRAINT "access_requests_role_check";--> statement-breakpoint
ALTER TABLE "users" DROP CONSTRAINT "users_role_check";--> statement-breakpoint
ALTER TABLE "users" DROP CONSTRAINT "users_professional_hospital_check";--> statement-breakpoint
ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_role_check" CHECK ("access_requests"."role" in ('doctor', 'hospital', 'nurse', 'pharmacist', 'midwife', 'secretary'));--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_role_check" CHECK ("users"."role" in ('patient', 'doctor', 'hospital', 'admin', 'nurse', 'pharmacist', 'midwife', 'secretary'));--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_professional_hospital_check" CHECK ("users"."role" not in ('doctor', 'hospital', 'secretary') or "users"."hospital_id" is not null);