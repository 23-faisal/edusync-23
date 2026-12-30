CREATE TYPE "public"."exam_result_publication_status" AS ENUM('draft', 'published');--> statement-breakpoint
ALTER TABLE "exam_results" ADD COLUMN "publication_status" "exam_result_publication_status" DEFAULT 'draft' NOT NULL;--> statement-breakpoint
ALTER TABLE "exam_results" ADD COLUMN "published_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "exam_results" ADD COLUMN "published_by_id" uuid;--> statement-breakpoint
ALTER TABLE "exam_results" ADD CONSTRAINT "exam_results_published_by_id_users_id_fk" FOREIGN KEY ("published_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;