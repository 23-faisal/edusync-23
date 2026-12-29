CREATE TYPE "public"."attendance_parent_contact_method" AS ENUM('call', 'sms', 'meeting', 'other');--> statement-breakpoint
CREATE TABLE "attendance_parent_contacts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL,
	"student_id" uuid NOT NULL,
	"parent_id" uuid,
	"alert_id" uuid,
	"method" "attendance_parent_contact_method" DEFAULT 'call' NOT NULL,
	"contacted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"note" text NOT NULL,
	"recorded_by_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attendance_parent_contacts" ADD CONSTRAINT "attendance_parent_contacts_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_parent_contacts" ADD CONSTRAINT "attendance_parent_contacts_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_parent_contacts" ADD CONSTRAINT "attendance_parent_contacts_parent_id_parents_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."parents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_parent_contacts" ADD CONSTRAINT "attendance_parent_contacts_alert_id_attendance_alerts_id_fk" FOREIGN KEY ("alert_id") REFERENCES "public"."attendance_alerts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_parent_contacts" ADD CONSTRAINT "attendance_parent_contacts_recorded_by_id_users_id_fk" FOREIGN KEY ("recorded_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attendance_parent_contacts_school_id_idx" ON "attendance_parent_contacts" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "attendance_parent_contacts_student_id_idx" ON "attendance_parent_contacts" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "attendance_parent_contacts_parent_id_idx" ON "attendance_parent_contacts" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "attendance_parent_contacts_alert_id_idx" ON "attendance_parent_contacts" USING btree ("alert_id");--> statement-breakpoint
CREATE INDEX "attendance_parent_contacts_created_at_idx" ON "attendance_parent_contacts" USING btree ("created_at");