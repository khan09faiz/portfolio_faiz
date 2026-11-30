-- Role-specific resumes. Idempotent: safe to run more than once.
ALTER TABLE "resumes" ADD COLUMN IF NOT EXISTS "role" text DEFAULT 'general' NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "resumes_role_id_idx" ON "resumes" USING btree ("role", "id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "resume_roles" (
	"slug" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"blurb" text DEFAULT '' NOT NULL,
	"published" boolean DEFAULT true NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
INSERT INTO "resume_roles" ("slug", "label", "blurb", "position") VALUES
	('ai-ml', 'AI / ML Engineer', 'LLMs, RAG, reinforcement learning, computer vision', 0),
	('software', 'Software Engineer', 'Backend, APIs, full-stack product engineering', 1),
	('data-science', 'Data Science', 'Analytics, modelling, SQL and experimentation', 2),
	('consulting', 'Consulting', 'Data & technology consulting, client delivery', 3),
	('founders-office', 'Founder''s Office', 'Strategy, operations and growth', 4)
ON CONFLICT ("slug") DO NOTHING;
