-- Bug Slayer leaderboard. Idempotent: safe to run more than once.
CREATE TABLE IF NOT EXISTS "dojo_scores" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"score" integer NOT NULL,
	"level" integer NOT NULL,
	"role" text,
	"linkedin" text,
	"nonce" text NOT NULL,
	"ip_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dojo_scores_nonce_unique" UNIQUE("nonce")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "dojo_scores_score_idx" ON "dojo_scores" USING btree ("score");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "dojo_scores_ip_created_idx" ON "dojo_scores" USING btree ("ip_hash", "created_at");
