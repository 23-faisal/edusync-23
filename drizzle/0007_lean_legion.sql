CREATE TYPE "public"."week_day" AS ENUM('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday');--> statement-breakpoint
CREATE TABLE "class_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"teacher_id" uuid NOT NULL,
	"class_id" uuid NOT NULL,
	"section_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "class_routines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_id" uuid NOT NULL,
	"section_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"teacher_id" uuid,
	"day_of_week" "week_day" NOT NULL,
	"start_time" text NOT NULL,
	"end_time" text NOT NULL,
	"room" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "class_assignments" ADD CONSTRAINT "class_assignments_teacher_id_teachers_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."teachers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_assignments" ADD CONSTRAINT "class_assignments_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_assignments" ADD CONSTRAINT "class_assignments_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_routines" ADD CONSTRAINT "class_routines_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_routines" ADD CONSTRAINT "class_routines_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_routines" ADD CONSTRAINT "class_routines_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_routines" ADD CONSTRAINT "class_routines_teacher_id_teachers_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."teachers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "class_assignments_section_unique" ON "class_assignments" USING btree ("class_id","section_id");--> statement-breakpoint
CREATE INDEX "class_assignments_teacher_id_idx" ON "class_assignments" USING btree ("teacher_id");--> statement-breakpoint
CREATE INDEX "class_assignments_class_id_idx" ON "class_assignments" USING btree ("class_id");--> statement-breakpoint
CREATE INDEX "class_assignments_section_id_idx" ON "class_assignments" USING btree ("section_id");--> statement-breakpoint
CREATE UNIQUE INDEX "class_routines_class_slot_unique" ON "class_routines" USING btree ("class_id","section_id","day_of_week","start_time");--> statement-breakpoint
CREATE INDEX "class_routines_class_id_idx" ON "class_routines" USING btree ("class_id");--> statement-breakpoint
CREATE INDEX "class_routines_section_id_idx" ON "class_routines" USING btree ("section_id");--> statement-breakpoint
CREATE INDEX "class_routines_subject_id_idx" ON "class_routines" USING btree ("subject_id");--> statement-breakpoint
CREATE INDEX "class_routines_teacher_id_idx" ON "class_routines" USING btree ("teacher_id");