ALTER TYPE "public"."user_role" ADD VALUE 'super_admin' BEFORE 'admin';--> statement-breakpoint
ALTER TYPE "public"."user_role" ADD VALUE 'accounts' BEFORE 'teacher';--> statement-breakpoint
ALTER TYPE "public"."user_role" ADD VALUE 'class_teacher' BEFORE 'teacher';