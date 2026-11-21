CREATE TYPE "public"."lesson_kind" AS ENUM('practice', 'lecture');--> statement-breakpoint
CREATE TABLE "assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"deadline_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lessons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_id" uuid NOT NULL,
	"title" text NOT NULL,
	"kind" "lesson_kind" NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"location" text,
	"meeting_url" text,
	"cancelled_at" timestamp with time zone,
	CONSTRAINT "lessons_positive_duration" CHECK ("lessons"."ends_at" > "lessons"."starts_at"),
	CONSTRAINT "lessons_location_or_url" CHECK (coalesce(length(btrim("lessons"."location")) > 0, false) or "lessons"."meeting_url" is not null),
	CONSTRAINT "lessons_https" CHECK ("lessons"."meeting_url" is null or "lessons"."meeting_url" like 'https://_%')
);
--> statement-breakpoint
CREATE TABLE "submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assignment_id" uuid NOT NULL,
	"student_id" text NOT NULL,
	"answer_text" text,
	"answer_url" text,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"grade" integer,
	"graded_by" text,
	"graded_at" timestamp with time zone,
	CONSTRAINT "submissions_assignment_student_unique" UNIQUE("assignment_id","student_id"),
	CONSTRAINT "submissions_has_answer" CHECK (coalesce(length(btrim("submissions"."answer_text")) > 0, false) or "submissions"."answer_url" is not null),
	CONSTRAINT "submissions_https" CHECK ("submissions"."answer_url" is null or "submissions"."answer_url" like 'https://_%'),
	CONSTRAINT "submissions_grade_range" CHECK ("submissions"."grade" between 1 and 5),
	CONSTRAINT "submissions_grade_complete" CHECK (("submissions"."grade" is null) = ("submissions"."graded_by" is null) and ("submissions"."grade" is null) = ("submissions"."graded_at" is null)),
	CONSTRAINT "submissions_positive_revision" CHECK ("submissions"."revision" >= 1)
);
--> statement-breakpoint
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_assignment_id_assignments_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "public"."assignments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_student_id_user_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_graded_by_user_id_fk" FOREIGN KEY ("graded_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assignments_group_deadline_idx" ON "assignments" USING btree ("group_id","deadline_at");--> statement-breakpoint
CREATE INDEX "lessons_group_starts_idx" ON "lessons" USING btree ("group_id","starts_at");