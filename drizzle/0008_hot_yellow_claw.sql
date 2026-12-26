CREATE TYPE "public"."school_status" AS ENUM('active', 'suspended', 'archived');--> statement-breakpoint
CREATE TABLE "school_holidays" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"date" date NOT NULL,
	"name" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "schools" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"status" "school_status" DEFAULT 'active' NOT NULL,
	"contact_email" text,
	"contact_phone" text,
	"address" text,
	"website" text,
	"logo_url" text,
	"primary_color" text,
	"working_days" jsonb DEFAULT '["monday","tuesday","wednesday","thursday","friday"]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
INSERT INTO "schools" ("id", "code", "name", "status", "working_days")
VALUES (
	'00000000-0000-4000-8000-000000000001',
	'EDUSYNC23',
	'EduSync 23 Demo School',
	'active',
	'["monday","tuesday","wednesday","thursday","friday"]'::jsonb
)
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
ALTER TABLE "academic_sessions" DROP CONSTRAINT "academic_sessions_name_unique";--> statement-breakpoint
ALTER TABLE "subjects" DROP CONSTRAINT "subjects_name_unique";--> statement-breakpoint
ALTER TABLE "subjects" DROP CONSTRAINT "subjects_code_unique";--> statement-breakpoint
ALTER TABLE "users" DROP CONSTRAINT "users_email_unique";--> statement-breakpoint
ALTER TABLE "grading_scales" DROP CONSTRAINT "grading_scales_name_unique";--> statement-breakpoint
ALTER TABLE "fee_categories" DROP CONSTRAINT "fee_categories_name_unique";--> statement-breakpoint
DROP INDEX "classes_session_name_unique";--> statement-breakpoint
DROP INDEX "sections_class_name_unique";--> statement-breakpoint
DROP INDEX "student_attendance_student_date_unique";--> statement-breakpoint
DROP INDEX "teacher_attendance_teacher_date_unique";--> statement-breakpoint
DROP INDEX "exam_results_exam_student_unique";--> statement-breakpoint
DROP INDEX "exam_schedules_exam_class_subject_unique";--> statement-breakpoint
DROP INDEX "exams_session_name_unique";--> statement-breakpoint
DROP INDEX "grade_bands_scale_grade_unique";--> statement-breakpoint
DROP INDEX "marks_exam_schedule_student_unique";--> statement-breakpoint
DROP INDEX "fee_payments_receipt_number_unique";--> statement-breakpoint
DROP INDEX "fee_structures_session_category_class_name_unique";--> statement-breakpoint
DROP INDEX "invoices_invoice_number_unique";--> statement-breakpoint
DROP INDEX "invoices_student_fee_unique";--> statement-breakpoint
DROP INDEX "student_fees_student_structure_unique";--> statement-breakpoint
DROP INDEX "class_assignments_section_unique";--> statement-breakpoint
DROP INDEX "students_admission_number_unique";--> statement-breakpoint
DROP INDEX "teacher_assignments_unique";--> statement-breakpoint
DROP INDEX "teachers_employee_id_unique";--> statement-breakpoint
DROP INDEX "class_routines_class_slot_unique";--> statement-breakpoint
ALTER TABLE "academic_sessions" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "classes" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "sections" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "subjects" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "student_attendance" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "teacher_attendance" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001';--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "username" text;--> statement-breakpoint
UPDATE "users" SET "username" = "email" WHERE "username" IS NULL;--> statement-breakpoint
ALTER TABLE "announcements" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001';--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "exam_results" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "exam_schedules" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "exams" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "grade_bands" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "grading_scales" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "marks" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "fee_categories" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "fee_payments" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "fee_structures" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "student_fees" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "class_assignments" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "parents" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "student_parents" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "teacher_assignments" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "teachers" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "class_routines" ADD COLUMN "school_id" uuid DEFAULT '00000000-0000-4000-8000-000000000001' NOT NULL;--> statement-breakpoint
ALTER TABLE "school_holidays" ADD CONSTRAINT "school_holidays_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "school_holidays_school_date_unique" ON "school_holidays" USING btree ("school_id","date");--> statement-breakpoint
CREATE INDEX "school_holidays_school_id_idx" ON "school_holidays" USING btree ("school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "schools_code_unique" ON "schools" USING btree ("code");--> statement-breakpoint
CREATE INDEX "schools_status_idx" ON "schools" USING btree ("status");--> statement-breakpoint
ALTER TABLE "academic_sessions" ADD CONSTRAINT "academic_sessions_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes" ADD CONSTRAINT "classes_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sections" ADD CONSTRAINT "sections_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_attendance" ADD CONSTRAINT "student_attendance_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_attendance" ADD CONSTRAINT "teacher_attendance_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_results" ADD CONSTRAINT "exam_results_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_schedules" ADD CONSTRAINT "exam_schedules_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exams" ADD CONSTRAINT "exams_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grade_bands" ADD CONSTRAINT "grade_bands_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grading_scales" ADD CONSTRAINT "grading_scales_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marks" ADD CONSTRAINT "marks_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fee_categories" ADD CONSTRAINT "fee_categories_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fee_payments" ADD CONSTRAINT "fee_payments_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fee_structures" ADD CONSTRAINT "fee_structures_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_fees" ADD CONSTRAINT "student_fees_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_assignments" ADD CONSTRAINT "class_assignments_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parents" ADD CONSTRAINT "parents_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_parents" ADD CONSTRAINT "student_parents_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_assignments" ADD CONSTRAINT "teacher_assignments_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teachers" ADD CONSTRAINT "teachers_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_routines" ADD CONSTRAINT "class_routines_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "academic_sessions_name_unique" ON "academic_sessions" USING btree ("school_id","name");--> statement-breakpoint
CREATE INDEX "academic_sessions_school_id_idx" ON "academic_sessions" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "classes_school_id_idx" ON "classes" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "sections_school_id_idx" ON "sections" USING btree ("school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "subjects_name_unique" ON "subjects" USING btree ("school_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "subjects_code_unique" ON "subjects" USING btree ("school_id","code");--> statement-breakpoint
CREATE INDEX "subjects_school_id_idx" ON "subjects" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "student_attendance_school_id_idx" ON "student_attendance" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "teacher_attendance_school_id_idx" ON "teacher_attendance" USING btree ("school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_school_email_unique" ON "users" USING btree ("school_id","email");--> statement-breakpoint
CREATE UNIQUE INDEX "users_school_username_unique" ON "users" USING btree ("school_id","username");--> statement-breakpoint
CREATE INDEX "users_school_id_idx" ON "users" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "announcements_school_id_idx" ON "announcements" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "audit_logs_school_id_idx" ON "audit_logs" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "notifications_school_id_idx" ON "notifications" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "exam_results_school_id_idx" ON "exam_results" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "exam_schedules_school_id_idx" ON "exam_schedules" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "exams_school_id_idx" ON "exams" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "grade_bands_school_id_idx" ON "grade_bands" USING btree ("school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "grading_scales_name_unique" ON "grading_scales" USING btree ("school_id","name");--> statement-breakpoint
CREATE INDEX "grading_scales_school_id_idx" ON "grading_scales" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "marks_school_id_idx" ON "marks" USING btree ("school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "fee_categories_name_unique" ON "fee_categories" USING btree ("school_id","name");--> statement-breakpoint
CREATE INDEX "fee_categories_school_id_idx" ON "fee_categories" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "fee_payments_school_id_idx" ON "fee_payments" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "fee_structures_school_id_idx" ON "fee_structures" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "invoices_school_id_idx" ON "invoices" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "student_fees_school_id_idx" ON "student_fees" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "class_assignments_school_id_idx" ON "class_assignments" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "parents_school_id_idx" ON "parents" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "student_parents_school_id_idx" ON "student_parents" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "students_school_id_idx" ON "students" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "teacher_assignments_school_id_idx" ON "teacher_assignments" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "teachers_school_id_idx" ON "teachers" USING btree ("school_id");--> statement-breakpoint
CREATE INDEX "class_routines_school_id_idx" ON "class_routines" USING btree ("school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "classes_session_name_unique" ON "classes" USING btree ("school_id","academic_session_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "sections_class_name_unique" ON "sections" USING btree ("school_id","class_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "student_attendance_student_date_unique" ON "student_attendance" USING btree ("school_id","student_id","date");--> statement-breakpoint
CREATE UNIQUE INDEX "teacher_attendance_teacher_date_unique" ON "teacher_attendance" USING btree ("school_id","teacher_id","date");--> statement-breakpoint
CREATE UNIQUE INDEX "exam_results_exam_student_unique" ON "exam_results" USING btree ("school_id","exam_id","student_id");--> statement-breakpoint
CREATE UNIQUE INDEX "exam_schedules_exam_class_subject_unique" ON "exam_schedules" USING btree ("school_id","exam_id","class_id","subject_id");--> statement-breakpoint
CREATE UNIQUE INDEX "exams_session_name_unique" ON "exams" USING btree ("school_id","academic_session_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "grade_bands_scale_grade_unique" ON "grade_bands" USING btree ("school_id","grading_scale_id","grade");--> statement-breakpoint
CREATE UNIQUE INDEX "marks_exam_schedule_student_unique" ON "marks" USING btree ("school_id","exam_schedule_id","student_id");--> statement-breakpoint
CREATE UNIQUE INDEX "fee_payments_receipt_number_unique" ON "fee_payments" USING btree ("school_id","receipt_number");--> statement-breakpoint
CREATE UNIQUE INDEX "fee_structures_session_category_class_name_unique" ON "fee_structures" USING btree ("school_id","academic_session_id","category_id","class_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "invoices_invoice_number_unique" ON "invoices" USING btree ("school_id","invoice_number");--> statement-breakpoint
CREATE UNIQUE INDEX "invoices_student_fee_unique" ON "invoices" USING btree ("school_id","student_fee_id");--> statement-breakpoint
CREATE UNIQUE INDEX "student_fees_student_structure_unique" ON "student_fees" USING btree ("school_id","student_id","fee_structure_id");--> statement-breakpoint
CREATE UNIQUE INDEX "class_assignments_section_unique" ON "class_assignments" USING btree ("school_id","class_id","section_id");--> statement-breakpoint
CREATE UNIQUE INDEX "students_admission_number_unique" ON "students" USING btree ("school_id","admission_number");--> statement-breakpoint
CREATE UNIQUE INDEX "teacher_assignments_unique" ON "teacher_assignments" USING btree ("school_id","teacher_id","subject_id","class_id","section_id");--> statement-breakpoint
CREATE UNIQUE INDEX "teachers_employee_id_unique" ON "teachers" USING btree ("school_id","employee_id");--> statement-breakpoint
CREATE UNIQUE INDEX "class_routines_class_slot_unique" ON "class_routines" USING btree ("school_id","class_id","section_id","day_of_week","start_time");