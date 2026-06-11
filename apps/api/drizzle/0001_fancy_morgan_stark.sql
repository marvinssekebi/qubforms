CREATE TYPE "public"."digest_cadence" AS ENUM('off', 'daily', 'weekly', 'monthly');--> statement-breakpoint
ALTER TABLE "workspaces" ADD COLUMN "digest_cadence" "digest_cadence" DEFAULT 'off' NOT NULL;--> statement-breakpoint
ALTER TABLE "workspaces" ADD COLUMN "digest_last_sent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "forms" ADD COLUMN "digest_last_sent_at" timestamp with time zone;