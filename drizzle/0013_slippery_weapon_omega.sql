CREATE TYPE "public"."attendance_alert_rule" AS ENUM('consecutive', 'monthly');--> statement-breakpoint
CREATE TABLE "attendance_alerts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL,
	"student_id" uuid NOT NULL,
	"recipient_user_id" uuid NOT NULL,
	"class_id" uuid,
	"section_id" uuid,
	"rule" "attendance_alert_rule" NOT NULL,
	"month" text NOT NULL,
	"threshold" integer NOT NULL,
	"absence_count" integer NOT NULL,
	"trigger_date" date NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attendance_alerts" ADD CONSTRAINT "attendance_alerts_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_alerts" ADD CONSTRAINT "attendance_alerts_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_alerts" ADD CONSTRAINT "attendance_alerts_recipient_user_id_users_id_fk" FOREIGN KEY ("recipient_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_alerts" ADD CONSTRAINT "attendance_alerts_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_alerts" ADD CONSTRAINT "attendance_alerts_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_alerts_student_rule_month_unique" ON "attendance_alerts" USING btree ("school_id","student_id","rule","month");--> statement-breakpoint
CREATE INDEX "attendance_alerts_school_id_idx" ON "attendance_alerts" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "attendance_alerts_recipient_read_idx" ON "attendance_alerts" USING btree ("recipient_user_id","read_at");--> statement-breakpoint
CREATE INDEX "attendance_alerts_student_id_idx" ON "attendance_alerts" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "attendance_alerts_created_at_idx" ON "attendance_alerts" USING btree ("created_at");